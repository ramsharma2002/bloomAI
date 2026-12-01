# Bloom - AI Business Growth Platform

Bloom is an AI-powered platform with four connected modules:

- Brand identity and eight-concept logo generation
- Responsive business website content and live preview
- Personalized marketing strategy and budget planning
- Business software and architecture recommendations
- Regeneration guidance, editable website copy, and saved results
- Downloads for selected logos, brand guidelines, generated strategies, and standalone website HTML

## Setup

1. Install backend dependencies:

   ```powershell
   python -m pip install -r requirements.txt
   ```

2. Install frontend dependencies:

   ```powershell
   npm install
   ```

3. Create your local environment:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Edit `.env` and set a unique `JWT_SECRET` of at least 32 characters. Add a `GEMINI_API_KEY` from Google AI Studio to enable AI generation. Keep the key private and restart the backend after changing it. Existing installations can add `GEMINI_API_KEY` to their `.env`; the Gemini text and image model defaults can be overridden with `GEMINI_TEXT_MODEL` and `GEMINI_IMAGE_MODEL`.

   The default text model is `gemini-3.1-flash-lite`. If your `.env` explicitly sets another model, change that setting as well to use the default.

   Brand generation makes eight separate image requests. Gemini image generation may require a paid API tier and can incur charges, including for images generated before a later request fails. Check your model access, rate limits, and billing in Google AI Studio.

5. Start the backend:

   ```powershell
   python -m uvicorn backend.main:app --reload
   ```

6. In another terminal, start the frontend:

   ```powershell
   npm run dev
   ```

Open `http://localhost:5173`.

## Production build

```powershell
npm run build
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

Open `http://localhost:8000`.

The default SQLite database can be replaced with PostgreSQL by setting `DATABASE_URL`.

The website HTML download is a static export; it is not automatically hosted or published. Marketing plans and software recommendations are generated as advice and do not launch campaigns or provision external services. Email verification, password recovery, organization/team accounts, and production deployment integrations still need to be configured before a public launch.
