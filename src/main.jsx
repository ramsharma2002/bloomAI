import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const MODULES = [
  { id: "brand", number: "01", title: "Brand identity", subtitle: "Create a memorable visual identity", icon: "✦" },
  { id: "website", number: "02", title: "Website builder", subtitle: "Turn your brand into a live presence", icon: "⌂" },
  { id: "marketing", number: "03", title: "Marketing AI", subtitle: "Build a strategy that converts", icon: "◎" },
  { id: "software", number: "04", title: "Software advisor", subtitle: "Plan the right tools for growth", icon: "▦" },
];
const PROFILE_FIELDS = ["name", "industry", "description", "address", "email", "phone", "services", "size"];


const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 
  "https://bloomai-2.onrender.com";

const api = async (path, options = {}) => {
  const token = localStorage.getItem("bloom_token");

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const text = await response.text();

  let body = null;

  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      throw new Error("Server returned an invalid response.");
    }
  }

  if (!response.ok) {
    throw new Error(body?.detail || "Something went wrong.");
  }

  return body;
};

const safeFileName = (value) => (value || "bloom").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bloom";
const downloadFile = (name, contents, type) => {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
const websiteHtml = (data, profile) => {
  const accent = data.brand_colors?.find((color) => /^#[0-9a-f]{6}$/i.test(color.hex))?.hex || "#52795f";
  const logo = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data.brand_logo || "") ? `<img class="logo" src="${data.brand_logo}" alt="">` : "";
  const services = (data.services || []).map((service) => `<article><h3>${escapeHtml(service.title)}</h3><p>${escapeHtml(service.description)}</p></article>`).join("");
  const reasons = (data.why_us || []).map((reason) => `<li>${escapeHtml(reason)}</li>`).join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${escapeHtml(data.hero?.subheading || "")}"><title>${escapeHtml(profile.name || "Business")}</title>
<style>*{box-sizing:border-box}body{margin:0;color:#202720;font:16px/1.6 Inter,Arial,sans-serif}header{height:76px;padding:12px max(24px,calc((100% - 1100px)/2));display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #eee}header a{color:inherit;text-decoration:none}.logo{max-height:42px;max-width:130px;object-fit:contain}.hero{text-align:center;background:#f0f4ef;padding:100px 24px}.hero h1{max-width:780px;margin:12px auto;font:500 clamp(38px,7vw,68px)/1.04 Georgia,serif}.hero p{max-width:620px;margin:16px auto 28px;color:#667067}.cta{display:inline-block;background:${accent};color:white;padding:13px 22px;border-radius:5px;text-decoration:none}.section{max-width:1100px;margin:auto;padding:64px 24px}.section h2{font:500 36px Georgia,serif}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}article{padding:22px;border:1px solid #e8eae6;border-radius:8px}article p,li{color:#626c62}footer{background:#f6f7f5;padding:30px 24px;text-align:center;color:#626c62}@media(max-width:600px){.hero{padding:70px 20px}.section{padding:44px 20px}}</style></head>
<body><header>${logo}<b>${escapeHtml(profile.name || "Business")}</b><nav><a href="#about">About</a> &nbsp; <a href="#services">Services</a> &nbsp; <a href="#contact">Contact</a></nav></header>
<main><section class="hero"><small>${escapeHtml(data.hero?.eyebrow || "")}</small><h1>${escapeHtml(data.hero?.headline || profile.name || "Welcome")}</h1><p>${escapeHtml(data.hero?.subheading || "")}</p><a class="cta" href="#contact">${escapeHtml(data.hero?.cta || "Get in touch")}</a></section>
<section class="section" id="about"><h2>About us</h2><p>${escapeHtml(data.about || profile.description || "")}</p>${reasons ? `<ul>${reasons}</ul>` : ""}</section>
<section class="section" id="services"><h2>How we can help</h2><div class="cards">${services}</div></section>
<section class="section" id="contact"><h2>${escapeHtml(data.contact_heading || "Let's talk")}</h2><p>${escapeHtml(profile.address || "")}</p><p>${profile.email ? `<a href="mailto:${escapeHtml(profile.email)}">${escapeHtml(profile.email)}</a>` : ""} ${profile.phone ? `· <a href="tel:${escapeHtml(profile.phone)}">${escapeHtml(profile.phone)}</a>` : ""}</p></section></main>
<footer>© ${new Date().getFullYear()} ${escapeHtml(profile.name || "Business")}</footer></body></html>`;
};

function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function Auth({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await api(`/api/${mode}`, { method: "POST", body: JSON.stringify({ email, password }) });
      localStorage.setItem("bloom_token", result.token);
      onAuth(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="brand-mark">b</div>
        <h1>Business growth,<br />beautifully planned.</h1>
        <p>Four intelligent tools. One connected growth platform.</p>
        <div className="auth-orbit"><span /><span /><span /></div>
      </section>
      <section className="auth-panel">
        <form className="auth-card" onSubmit={submit}>
          <div className="mobile-logo"><div className="brand-mark">b</div><b>Bloom</b></div>
          <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
          <p>{mode === "login" ? "Continue building your business." : "Start transforming your business."}</p>
          <Field label="Email address"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@company.com" /></Field>
          <Field label="Password"><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="At least 8 characters" /></Field>
          {error && <div className="alert">{error}</div>}
          <button className="primary" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"} <span>→</span></button>
          <button type="button" className="text-button" onClick={() => setMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? "New to Bloom? Create an account" : "Already have an account? Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}

function Sidebar({ active, setActive, profile, onLogout, open }) {
  const completion = PROFILE_FIELDS.filter((field) => profile[field]?.trim()).length;
  const ready = Boolean(profile.name?.trim() && profile.industry?.trim());
  return (
    <aside id="main-navigation" className={`sidebar ${open ? "open" : ""}`}>
      <div className="logo"><div className="brand-mark">b</div><span>Bloom</span></div>
      <nav>
        <button className={active === "dashboard" ? "active" : ""} aria-current={active === "dashboard" ? "page" : undefined} onClick={() => setActive("dashboard")}><span>⌑</span> Overview</button>
        <div className="nav-label">AI WORKSPACE</div>
        {MODULES.map((module) => (
          <button key={module.id} className={active === module.id ? "active" : ""} aria-current={active === module.id ? "page" : undefined} onClick={() => setActive(module.id)}>
            <span>{module.icon}</span>{module.title}
          </button>
        ))}
        <div className="nav-label">ACCOUNT</div>
        <button className={active === "profile" ? "active" : ""} aria-current={active === "profile" ? "page" : undefined} onClick={() => setActive("profile")}><span>◎</span> Company profile</button>
        <button className={active === "history" ? "active" : ""} aria-current={active === "history" ? "page" : undefined} onClick={() => setActive("history")}><span>↻</span> Generation history</button>
      </nav>
      <div className="sidebar-bottom">
        <div className="profile-health"><span>{completion}/{PROFILE_FIELDS.length}</span><div><b>Profile setup</b><small>{ready ? "Ready to generate" : "Add name and industry"}</small></div></div>
        <button className="logout" onClick={onLogout}>Log out</button>
      </div>
    </aside>
  );
}

function Header({ active, profile, onMenu, menuOpen }) {
  const title = active === "dashboard" ? "Overview" : active === "profile" ? "Company profile" : active === "history" ? "Generation history" : MODULES.find((m) => m.id === active)?.title;
  return (
    <header className="topbar">
      <button className="menu" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="main-navigation" onClick={onMenu}>☰</button>
      <div><small>WORKSPACE</small><h2>{title}</h2></div>
      <div className="header-company"><span>{(profile.name || "Your Company").charAt(0).toUpperCase()}</span><div><b>{profile.name || "Your Company"}</b><small>{profile.industry || "Add an industry"}</small></div></div>
    </header>
  );
}

function Dashboard({ profile, setActive, results }) {
  const latest = Object.fromEntries(MODULES.map((m) => [m.id, results.find((r) => r.module === m.id)]));
  const completedModules = MODULES.filter((module) => latest[module.id]).length;
  const profileReady = Boolean(profile.name?.trim() && profile.industry?.trim());
  return (
    <div className="dashboard">
      <section className="welcome">
        <div className="welcome-copy">
          <small>YOUR GROWTH HUB</small>
          <h1>{profile.name ? `Let's grow ${profile.name}.` : "Let's grow your business."}</h1>
          <p>Bring your ideas to life, one step at a time. Your tools and business details are all right here.</p>
          <button className="primary" onClick={() => setActive("profile")}>{profileReady ? "View your profile" : "Set up your profile"} <span aria-hidden="true">→</span></button>
        </div>
        <div className="welcome-summary">
          <span className="summary-icon" aria-hidden="true">✦</span>
          <small>YOUR WORKSPACE</small>
          <strong>{completedModules} <span>/ {MODULES.length}</span></strong>
          <p>tools with saved results</p>
        </div>
      </section>
      <section className="workspace-section" aria-labelledby="workspace-title">
        <div className="section-heading"><div><small>YOUR TOOLKIT</small><h2 id="workspace-title">Make your next move</h2><p>Pick a starting point for your business.</p></div><span>{completedModules} of {MODULES.length} started</span></div>
        <div className="module-grid">
        {MODULES.map((module) => (
          <button className="module-card" key={module.id} onClick={() => setActive(module.id)}>
            <div className="module-card-top"><span className="module-icon" aria-hidden="true">{module.icon}</span><small>{module.number} / 04</small></div>
            <h3>{module.title}</h3>
            <p>{module.subtitle}</p>
            <div className="card-status"><span>{latest[module.id] ? "View latest result" : "Get started"}</span><span className="card-arrow" aria-hidden="true">↗</span></div>
          </button>
        ))}
        </div>
      </section>
      <section className="business-snapshot">
        <div className="snapshot-title"><div><small>CONNECTED CONTEXT</small><h3>Business snapshot</h3></div><button onClick={() => setActive("profile")}>Edit profile</button></div>
        <div className="snapshot-grid">
          <div><small>COMPANY</small><b>{profile.name || "Not added"}</b></div>
          <div><small>INDUSTRY</small><b>{profile.industry || "Not added"}</b></div>
          <div><small>SCALE</small><b>{profile.size || "Not added"}</b></div>
        </div>
      </section>
    </div>
  );
}

function ProfilePage({ profile, setProfile, notify }) {
  const [draft, setDraft] = useState(profile);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(profile), [profile]);
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await api("/api/profile", { method: "PUT", body: JSON.stringify(draft) });
      setProfile(result);
      notify("Company profile saved");
    } catch (err) { notify(err.message, true); }
    finally { setBusy(false); }
  };
  const change = (key) => (event) => setDraft({ ...draft, [key]: event.target.value });
  return (
    <form className="content-page profile-page" onSubmit={save}>
      <div className="page-heading"><div><small>SHARED CONTEXT</small><h1>Company profile</h1><p>One source of truth for every AI tool.</p></div><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save changes"} <span>✓</span></button></div>
      <section className="form-card">
        <h3>Core information</h3>
        <div className="form-grid">
          <Field label="Company name"><input value={draft.name} onChange={change("name")} placeholder="Acme Studio" /></Field>
          <Field label="Industry"><input value={draft.industry} onChange={change("industry")} placeholder="Software, retail, hospitality…" /></Field>
          <Field label="Company size"><select value={draft.size} onChange={change("size")}><option value="">Select size</option><option>Solo / Founder</option><option>2–10 employees</option><option>11–50 employees</option><option>51–200 employees</option><option>200+ employees</option></select></Field>
          <Field label="Business email"><input type="email" value={draft.email} onChange={change("email")} placeholder="hello@company.com" /></Field>
        </div>
        <Field label="Company description"><textarea value={draft.description} onChange={change("description")} rows={4} placeholder="What does your company do, for whom, and what makes it different?" /></Field>
      </section>
      <section className="form-card">
        <h3>Contact & services</h3>
        <div className="form-grid">
          <Field label="Business address"><input value={draft.address} onChange={change("address")} placeholder="City, state or full address" /></Field>
          <Field label="Phone number"><input value={draft.phone} onChange={change("phone")} placeholder="+91 00000 00000" /></Field>
        </div>
        <Field label="Services offered"><textarea value={draft.services} onChange={change("services")} rows={4} placeholder="Separate services with commas or new lines" /></Field>
      </section>
    </form>
  );
}

function BrandResult({ data, onEdit, companyName }) {
  const selectedLogo = data.logos?.[data.selected_logo || 0];
  const logoExtension = selectedLogo?.startsWith("data:image/jpeg;") ? "jpg" : selectedLogo?.startsWith("data:image/webp;") ? "webp" : "png";
  const exportGuidelines = () => {
    const palette = (data.colors || []).map((color) => `- **${color.name}** (${color.hex}): ${color.usage}`).join("\n");
    const guide = `# ${companyName || "Brand"} guidelines\n\n${data.summary || ""}\n\n## Logo direction\n${data.logo_direction || ""}\n\n## Colors\n${palette}\n\n## Typography\n- Headings: ${data.typography?.heading || ""}\n- Body: ${data.typography?.body || ""}\n- Guidance: ${data.typography?.guidance || ""}\n`;
    downloadFile(`${safeFileName(companyName)}-brand-guidelines.md`, guide, "text/markdown");
  };
  return (
    <div className="brand-result-wrap">
      <div className="result-toolbar">
        {selectedLogo && <a className="secondary-button" href={selectedLogo} download={`${safeFileName(companyName)}-logo.${logoExtension}`}>Download selected logo</a>}
        <button type="button" className="secondary-button" onClick={exportGuidelines}>Download brand guide</button>
      </div>
      <div className="result-grid brand-result">
      <div className="logo-section">
        <div className="result-heading"><small>LOGO CONCEPTS</small><h3>Choose a direction</h3></div>
        <div className="logo-grid">{data.logos?.map((logo, index) => <button key={index} className={data.selected_logo === index ? "selected" : ""} onClick={() => onEdit({ ...data, selected_logo: index })}><img src={logo} alt={`Logo concept ${index + 1}`} /></button>)}</div>
      </div>
      <div className="guidelines">
        <small>BRAND GUIDELINES</small><h3>{data.summary}</h3>
        <b>Palette</b>
        <div className="swatches">{data.colors?.map((color) => <div key={color.hex}><span style={{ background: color.hex }} /><small>{color.name}<br />{color.hex}</small></div>)}</div>
        <b>Typography</b><p>{data.typography?.heading} / {data.typography?.body}</p><p>{data.typography?.guidance}</p>
        <b>Creative direction</b><p>{data.logo_direction}</p>
      </div>
      </div>
    </div>
  );
}

function WebsiteResult({ data, profile, onSave, notify }) {
  const [draft, setDraft] = useState(data);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(data), [data]);
  const updateHero = (key, value) => setDraft((current) => ({ ...current, hero: { ...current.hero, [key]: value } }));
  const updateService = (index, key, value) => setDraft((current) => ({
    ...current,
    services: current.services.map((service, i) => i === index ? { ...service, [key]: value } : service),
  }));
  const save = async () => {
    setSaving(true);
    try {
      if (await onSave(draft)) {
        setEditing(false);
        notify("Website content saved");
      }
    } finally { setSaving(false); }
  };
  const exportWebsite = () => downloadFile(`${safeFileName(profile.name)}-website.html`, websiteHtml(draft, profile), "text/html");
  const accent = draft.brand_colors?.find((color) => /^#[0-9a-f]{6}$/i.test(color.hex))?.hex || "#52795f";
  return (
    <div className="website-result">
      <div className="result-toolbar">
        <button type="button" className="secondary-button" onClick={() => setEditing(!editing)}>{editing ? "Close editor" : "Edit website copy"}</button>
        <button type="button" className="secondary-button" onClick={exportWebsite}>Download website HTML</button>
      </div>
      {editing && <section className="website-editor">
        <h3>Edit your website copy</h3>
        <Field label="Headline"><input value={draft.hero?.headline || ""} onChange={(event) => updateHero("headline", event.target.value)} /></Field>
        <Field label="Subheading"><textarea rows={3} value={draft.hero?.subheading || ""} onChange={(event) => updateHero("subheading", event.target.value)} /></Field>
        <Field label="Call-to-action button"><input value={draft.hero?.cta || ""} onChange={(event) => updateHero("cta", event.target.value)} /></Field>
        <Field label="About"><textarea rows={4} value={draft.about || ""} onChange={(event) => setDraft({ ...draft, about: event.target.value })} /></Field>
        {(draft.services || []).map((service, index) => <div className="service-editor" key={index}>
          <Field label={`Service ${index + 1} title`}><input value={service.title || ""} onChange={(event) => updateService(index, "title", event.target.value)} /></Field>
          <Field label="Description"><textarea rows={2} value={service.description || ""} onChange={(event) => updateService(index, "description", event.target.value)} /></Field>
        </div>)}
        <button type="button" className="primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save website copy"} <span>✓</span></button>
      </section>}
      <div className="website-preview">
        <div className="preview-toolbar"><span /><span /><span /><b>{profile.name || "Your Website"}</b></div>
        <div className="preview-page">
          <nav>{draft.brand_logo && <img className="preview-logo" src={draft.brand_logo} alt="" />}<b>{profile.name || "Brand"}</b><div>About&nbsp;&nbsp;&nbsp; Services&nbsp;&nbsp;&nbsp; Contact</div></nav>
          <section className="preview-hero"><small>{draft.hero?.eyebrow}</small><h1>{draft.hero?.headline}</h1><p>{draft.hero?.subheading}</p><button style={{ backgroundColor: accent }}>{draft.hero?.cta || "Get started"} →</button></section>
          <section className="preview-about"><small>ABOUT</small><p>{draft.about}</p>{draft.why_us?.length > 0 && <ul>{draft.why_us.map((item, index) => <li key={index}>{item}</li>)}</ul>}</section>
          <section className="preview-services"><small>WHAT WE OFFER</small><div>{draft.services?.map((service, i) => <article key={i}><span>0{i + 1}</span><h3>{service.title}</h3><p>{service.description}</p></article>)}</div></section>
          <section className="preview-contact"><h3>{draft.contact_heading || "Let's talk"}</h3><p>{profile.address}</p><p>{profile.email} {profile.phone}</p></section>
        </div>
      </div>
    </div>
  );
}

function GenericResult({ data, module }) {
  return (
    <div className="generic-result">
      <div className="result-toolbar"><button type="button" className="secondary-button" onClick={() => downloadFile(`bloom-${module}-result.json`, JSON.stringify(data, null, 2), "application/json")}>Download result JSON</button></div>
      {Object.entries(data).map(([key, value]) => {
        if (key === "logos" || key === "selected_logo") return null;
        return <section key={key} className="result-section"><small>{key.replaceAll("_", " ").toUpperCase()}</small>
          {typeof value === "string" ? <p>{value}</p> : Array.isArray(value) ? <div className="result-list">
            {value.map((item, i) => typeof item === "string" ? <p key={i}>{item}</p> : <article key={i}>{Object.entries(item).map(([k, v]) => <div key={k}><b>{k.replaceAll("_", " ")}</b><span>{Array.isArray(v) ? v.join(", ") : String(v)}</span></div>)}</article>)}
          </div> : <pre>{JSON.stringify(value, null, 2)}</pre>}
        </section>;
      })}
    </div>
  );
}

function ModulePage({ module, profile, results, setResults, notify }) {
  const [busy, setBusy] = useState(false);
  const [inputs, setInputs] = useState({});
  const [generationError, setGenerationError] = useState(null);
  const latest = results.find((r) => r.module === module.id);
  const change = (key) => (event) => setInputs({ ...inputs, [key]: event.target.value });
  const generate = async () => {
    setBusy(true);
    setGenerationError(null);
    try {
      const { feedback = "", ...preferences } = inputs;
      const result = await api(`/api/generate/${module.id}`, { method: "POST", body: JSON.stringify({ inputs: preferences, feedback }) });
      setResults((current) => [result, ...current.filter((item) => item.id !== result.id)]);
      notify("Generation complete");
    } catch (err) { setGenerationError({ module: module.id, message: err.message }); }
    finally { setBusy(false); }
  };
  const saveResult = async (data) => {
    try {
      const result = await api(`/api/results/${latest.id}`, { method: "PUT", body: JSON.stringify({ data }) });
      setResults((current) => current.map((item) => item.id === result.id ? result : item));
      return true;
    } catch (err) { notify(err.message, true); }
    return false;
  };
  const deleteLatest = async () => {
    try {
      await api(`/api/results/${latest.id}`, { method: "DELETE" });
      setResults((current) => current.filter((item) => item.id !== latest.id));
      notify("Result deleted");
    } catch (err) { notify(err.message, true); }
  };
  return (
    <div className="content-page module-page">
      <div className="page-heading"><div><small>AI WORKSPACE · {module.number}</small><h1>{module.title}</h1><p>{module.subtitle}</p></div><div className="page-actions">{latest && <button className="secondary-button danger-button" onClick={deleteLatest}>Delete result</button>}<button className="primary" onClick={generate} disabled={busy || !profile.name || !profile.industry}>{busy ? "Generating…" : latest ? "Regenerate" : "Generate"} <span>✦</span></button></div></div>
      {generationError?.module === module.id && <div className="alert" role="alert">{generationError.message}</div>}
      {busy && <div className="inline-warning" role="status">{module.id === "brand" ? "Generating brand guidelines and eight logos. This can take several minutes; please keep this page open." : "Generating your result. This may take a moment."}</div>}
      <section className="generator-layout">
        <aside className="generator-inputs">
          <h3>Preferences</h3>
          {module.id === "brand" && <>
            <Field label="Preferred colors"><input value={inputs.colors || ""} onChange={change("colors")} placeholder="Blue, warm gold, earthy green" /></Field>
            <Field label="Typography style"><input value={inputs.fonts || ""} onChange={change("fonts")} placeholder="Modern, editorial, friendly…" /></Field>
            <Field label="Tagline"><input value={inputs.tagline || ""} onChange={change("tagline")} placeholder="Optional tagline" /></Field>
            <Field label="Logo style"><textarea value={inputs.style || ""} onChange={change("style")} rows={4} placeholder="Minimal, geometric, illustrated…" /></Field>
          </>}
          {module.id === "website" && <>
            <Field label="Website goal"><input value={inputs.goal || ""} onChange={change("goal")} placeholder="Generate leads, sell products…" /></Field>
            <Field label="Tone of voice"><select value={inputs.tone || ""} onChange={change("tone")}><option value="">Select tone</option><option>Professional</option><option>Friendly</option><option>Bold</option><option>Luxurious</option></select></Field>
            <Field label="Must-have sections"><textarea value={inputs.sections || ""} onChange={change("sections")} rows={4} placeholder="Pricing, case studies, FAQ…" /></Field>
          </>}
          {module.id === "marketing" && <>
            <Field label="Monthly budget"><input value={inputs.budget || ""} onChange={change("budget")} placeholder="₹50,000" /></Field>
            <Field label="Business goal"><input value={inputs.goal || ""} onChange={change("goal")} placeholder="Acquire 100 leads per month" /></Field>
            <Field label="Target audience"><textarea value={inputs.audience || ""} onChange={change("audience")} rows={3} placeholder="Age, location, needs…" /></Field>
            <Field label="Preferred channels"><input value={inputs.channels || ""} onChange={change("channels")} placeholder="SEO, Instagram, Google Ads" /></Field>
          </>}
          {module.id === "software" && <>
            <Field label="Required workflows"><textarea value={inputs.workflows || ""} onChange={change("workflows")} rows={4} placeholder="Lead follow-up, attendance, billing…" /></Field>
            <Field label="Integration needs"><textarea value={inputs.integrations || ""} onChange={change("integrations")} rows={3} placeholder="Payment gateway, accounting, CRM…" /></Field>
            <Field label="Budget level"><select value={inputs.budget || ""} onChange={change("budget")}><option value="">Select level</option><option>Lean / startup</option><option>Mid-market</option><option>Enterprise</option></select></Field>
          </>}
          {latest && <Field label="Regeneration guidance"><textarea value={inputs.feedback || ""} onChange={change("feedback")} rows={3} placeholder="What should change in the next version?" /></Field>}
          {!profile.name || !profile.industry ? <div className="inline-warning">Add company name and industry in your profile first.</div> : null}
        </aside>
        <div className="generator-output">
          {latest ? (
            module.id === "brand" ? <BrandResult data={latest.data} onEdit={saveResult} companyName={profile.name} /> :
            module.id === "website" ? <WebsiteResult data={latest.data} profile={profile} onSave={saveResult} notify={notify} /> :
            <GenericResult data={latest.data} module={module.id} />
          ) : <div className="empty-output"><div>{module.icon}</div><h3>Your {module.title.toLowerCase()} will appear here</h3><p>Complete the preferences, then generate a tailored result.</p></div>}
        </div>
      </section>
    </div>
  );
}

function HistoryPage({ results, setActive, setResults, notify }) {
  const remove = async (id) => {
    try {
      await api(`/api/results/${id}`, { method: "DELETE" });
      setResults((current) => current.filter((result) => result.id !== id));
      notify("Result deleted");
    } catch (error) { notify(error.message, true); }
  };
  return (
    <div className="content-page">
      <div className="page-heading"><div><small>YOUR WORK</small><h1>Generation history</h1><p>Revisit and manage saved AI results.</p></div></div>
      {results.length ? <div className="history-list">{results.map((result) => <div className="history-item" key={result.id}><button className="history-open" onClick={() => setActive(result.module)}><span className="history-icon">{MODULES.find((m) => m.id === result.module)?.icon}</span><div><b>{MODULES.find((m) => m.id === result.module)?.title}</b><small>{new Date(result.created_at).toLocaleString()}</small></div><span>Open →</span></button><button className="secondary-button danger-button" onClick={() => remove(result.id)}>Delete</button></div>)}</div> : <div className="empty-history">No generations yet.</div>}
    </div>
  );
}

function App() {
  const [auth, setAuth] = useState(() => !!localStorage.getItem("bloom_token"));
  const [profile, setProfile] = useState({});
  const [results, setResults] = useState([]);
  const [active, setActive] = useState("dashboard");
  const [toast, setToast] = useState("");
  const [menu, setMenu] = useState(false);
  const notify = (message, error = false) => {
    setToast({ message, error });
    window.setTimeout(() => setToast(""), 4000);
  };
  useEffect(() => {
    if (!auth) return;
    Promise.all([api("/api/profile"), api("/api/results")]).then(([profileResult, resultList]) => {
      setProfile(profileResult);
      setResults(resultList);
    }).catch((error) => {
      if (error.message.includes("sign in") || error.message.includes("session")) {
        localStorage.removeItem("bloom_token");
        setAuth(false);
      }
    });
  }, [auth]);
  if (!auth) return <Auth onAuth={() => setAuth(true)} />;
  const module = MODULES.find((item) => item.id === active);
  return (
    <div className="app-shell">
      <Sidebar open={menu} active={active} setActive={(value) => { setActive(value); setMenu(false); }} profile={profile} onLogout={() => { localStorage.removeItem("bloom_token"); setAuth(false); }} />
      {menu && <div className="mobile-backdrop" onClick={() => setMenu(false)} />}
      <main className="main-shell">
        <Header active={active} profile={profile} onMenu={() => setMenu(!menu)} menuOpen={menu} />
        {active === "dashboard" && <Dashboard profile={profile} setActive={setActive} results={results} />}
        {active === "profile" && <ProfilePage profile={profile} setProfile={setProfile} notify={notify} />}
        {module && <ModulePage module={module} profile={profile} results={results} setResults={setResults} notify={notify} />}
        {active === "history" && <HistoryPage results={results} setActive={setActive} setResults={setResults} notify={notify} />}
      </main>
      {toast && <div className={`toast ${toast.error ? "error" : ""}`}>{toast.error ? "!" : "✓"} {toast.message}</div>}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
