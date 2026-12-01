import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend import main


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("JWT_SECRET", "test-secret-with-more-than-thirty-two-characters")
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_sessions = sessionmaker(bind=engine, expire_on_commit=False)
    main.Base.metadata.create_all(engine)

    def override_db_session():
        with testing_sessions() as db:
            yield db

    main.app.dependency_overrides[main.db_session] = override_db_session
    with TestClient(main.app) as test_client:
        yield test_client, testing_sessions
    main.app.dependency_overrides.clear()
    main.Base.metadata.drop_all(engine)
    engine.dispose()


def test_website_generation_uses_feedback_and_selected_brand(client, monkeypatch):
    test_client, testing_sessions = client
    registration = test_client.post(
        "/api/register",
        json={"email": "owner@example.com", "password": "secure-password"},
    )
    assert registration.status_code == 200
    headers = {"Authorization": f"Bearer {registration.json()['token']}"}

    profile = {
        "name": "Northstar Studio",
        "industry": "Design",
        "description": "A small design studio.",
        "address": "",
        "email": "",
        "phone": "",
        "services": "Brand strategy",
        "size": "2–10 employees",
    }
    assert test_client.put("/api/profile", json=profile, headers=headers).status_code == 200

    with testing_sessions() as db:
        user = db.scalar(select(main.User).where(main.User.email == "owner@example.com"))
        db.add(main.Result(
            user_id=user.id,
            module="brand",
            data={
                "colors": [{"name": "Forest", "hex": "#123456", "usage": "Accent"}],
                "logos": ["data:image/png;base64,iVBORw0KGgo="],
                "selected_logo": 0,
            },
            created_at="2026-01-01T00:00:00+00:00",
        ))
        db.commit()

    received_context = {}

    async def fake_gemini_post(model, payload, timeout=120):
        assert model == "gemini-3.1-flash-lite"
        assert payload["generationConfig"]["responseMimeType"] == "application/json"
        received_context.update(json.loads(payload["contents"][0]["parts"][0]["text"]))
        return {"candidates": [{"content": {"parts": [{"text": json.dumps({
            "hero": {"eyebrow": "Hello", "headline": "Thoughtful design", "subheading": "For growing teams", "cta": "Talk to us"},
            "about": "About the studio",
            "services": [{"title": "Strategy", "description": "Positioning and brand direction."}],
            "why_us": ["Small dedicated team"],
            "contact_heading": "Start a conversation",
        })}]}, "finishReason": "STOP"}]}

    monkeypatch.delenv("GEMINI_TEXT_MODEL", raising=False)
    monkeypatch.setattr(main, "gemini_post", fake_gemini_post)
    response = test_client.post(
        "/api/generate/website",
        headers=headers,
        json={"inputs": {"goal": "Get leads"}, "feedback": "Make the headline warmer."},
    )

    assert response.status_code == 200
    result = response.json()["data"]
    assert received_context["regeneration_feedback"] == "Make the headline warmer."
    assert received_context["brand_guidelines"]["colors"][0]["hex"] == "#123456"
    assert result["brand_logo"] == "data:image/png;base64,iVBORw0KGgo="
    assert result["brand_colors"][0]["hex"] == "#123456"


def test_generation_feedback_has_a_reasonable_length_limit(client):
    test_client, _ = client
    registration = test_client.post(
        "/api/register",
        json={"email": "owner@example.com", "password": "secure-password"},
    )
    headers = {"Authorization": f"Bearer {registration.json()['token']}"}

    response = test_client.post(
        "/api/generate/website",
        headers=headers,
        json={"feedback": "x" * 2001},
    )

    assert response.status_code == 422


def test_brand_generation_uses_gemini_and_saves_eight_logos(client, monkeypatch):
    test_client, _ = client
    registration = test_client.post(
        "/api/register",
        json={"email": "owner@example.com", "password": "secure-password"},
    )
    headers = {"Authorization": f"Bearer {registration.json()['token']}"}
    profile = {
        "name": "Northstar Studio",
        "industry": "Design",
        "description": "A small design studio.",
        "address": "",
        "email": "",
        "phone": "",
        "services": "Brand strategy",
        "size": "2–10 employees",
    }
    assert test_client.put("/api/profile", json=profile, headers=headers).status_code == 200

    image_requests = []

    async def fake_gemini_post(model, payload, timeout=120):
        if model == "gemini-3.1-flash-lite":
            return {"candidates": [{"content": {"parts": [{"text": json.dumps({
                "summary": "A thoughtful visual identity.",
                "colors": [],
                "typography": {},
                "logo_direction": "Minimal and geometric.",
            })}]}, "finishReason": "STOP"}]}
        assert model == "gemini-3.1-flash-lite-image"
        image_requests.append(payload)
        return {"candidates": [{"content": {"parts": [
            {"text": "Here is your logo."},
            {"inlineData": {"mimeType": "image/jpeg", "data": "iVBORw0KGgo="}},
        ]}, "finishReason": "STOP"}]}

    monkeypatch.delenv("GEMINI_TEXT_MODEL", raising=False)
    monkeypatch.delenv("GEMINI_IMAGE_MODEL", raising=False)
    monkeypatch.setattr(main, "gemini_post", fake_gemini_post)
    response = test_client.post("/api/generate/brand", headers=headers, json={})

    assert response.status_code == 200
    assert len(image_requests) == 8
    assert image_requests[0]["generationConfig"]["responseModalities"] == ["TEXT", "IMAGE"]
    assert response.json()["data"]["logos"] == ["data:image/jpeg;base64,iVBORw0KGgo="] * 8
    assert response.json()["data"]["selected_logo"] == 0


def test_gemini_request_authentication_and_quota_error(monkeypatch):
    seen_requests = []
    real_client = httpx.AsyncClient

    def handler(request):
        seen_requests.append(request)
        return httpx.Response(429, json={"error": {"message": "quota"}})

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(main.httpx, "AsyncClient", lambda **kwargs: real_client(transport=httpx.MockTransport(handler), **kwargs))

    with pytest.raises(main.HTTPException) as exc:
        asyncio.run(main.gemini_post("gemini-3.8-flash", {"contents": []}))

    assert exc.value.status_code == 502
    assert "quota" in exc.value.detail
    assert seen_requests[0].url.host == "generativelanguage.googleapis.com"
    assert seen_requests[0].url.path == "/v1beta/models/gemini-3.8-flash:generateContent"
    assert seen_requests[0].headers["x-goog-api-key"] == "test-key"


def test_gemini_missing_or_blocked_result_fails_explicitly():
    for response in ({}, {"candidates": [{"finishReason": "SAFETY"}]}):
        with pytest.raises(main.HTTPException) as exc:
            main.gemini_parts(response)
        assert exc.value.status_code == 502


def test_gemini_timeout_explains_possible_charges(monkeypatch):
    real_client = httpx.AsyncClient

    def handler(request):
        raise httpx.ReadTimeout("Timed out", request=request)

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(main.httpx, "AsyncClient", lambda **kwargs: real_client(transport=httpx.MockTransport(handler), **kwargs))

    with pytest.raises(main.HTTPException) as exc:
        asyncio.run(main.gemini_post("gemini-3.1-flash-lite", {"contents": []}))

    assert exc.value.status_code == 502
    assert "too long" in exc.value.detail
    assert "charges" in exc.value.detail


def test_logo_provider_failure_reports_unsaved_result(client, monkeypatch):
    test_client, testing_sessions = client
    registration = test_client.post("/api/register", json={"email": "owner@example.com", "password": "secure-password"})
    headers = {"Authorization": f"Bearer {registration.json()['token']}"}
    assert test_client.put("/api/profile", json={"name": "Example", "industry": "Design"}, headers=headers).status_code == 200
    requests = 0

    async def fake_gemini_post(model, payload, timeout=120):
        nonlocal requests
        requests += 1
        if requests == 1:
            return {"candidates": [{"content": {"parts": [{"text": '{"logo_direction":"minimal"}'}]}}]}
        if requests == 2:
            return {"candidates": [{"content": {"parts": [{"inlineData": {"mimeType": "image/png", "data": "aGVsbG8="}}]}}]}
        raise main.HTTPException(502, "Gemini rate limit or quota reached.")

    monkeypatch.setattr(main, "gemini_post", fake_gemini_post)
    response = test_client.post("/api/generate/brand", headers=headers, json={})

    assert response.status_code == 502
    assert "Logo 2 of 8 failed" in response.json()["detail"]
    assert "No brand result was saved" in response.json()["detail"]
    assert "charges" in response.json()["detail"]
    with testing_sessions() as db:
        assert db.scalars(select(main.Result)).all() == []
