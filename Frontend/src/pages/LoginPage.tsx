import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function LoginPage(){
  const {login}=useAuth(); const navigate=useNavigate();
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent){
    e.preventDefault();setBusy(true);setError("");
    try{await login(email,password,false);navigate("/",{replace:true});}
    catch(err:any){setError(err.message||"Unable to sign in.");}
    finally{setBusy(false);}
  }
  return <main className="sign-shell">
    <section className="sign-story">
      <div className="sign-brand"><span className="sign-mark">✚</span> GP AI <span>LAB</span></div>
      <div className="sign-content">
        <div className="sign-kicker">UNDERGRADUATE DISSERTATION · PORTFOLIO EDITION</div>
        <h1>Explore reasoning.<br/>Reflect on decisions.</h1>
        <p>Interactive educational decision-support, transparent rule-based feedback and reproducible synthetic model evaluation.</p>
        <div className="sign-cards"><span>01 · Commit a decision</span><span>02 · Compare heuristic evidence</span><span>03 · Reflect on agreement</span></div>
      </div>
      <div className="sign-foot">Mustafa Alhawamdeh · Computer Science (Artificial Intelligence)</div>
    </section>
    <section className="sign-form"><div className="sign-panel">
      <div className="sign-kicker dark">LOCAL DEMONSTRATION</div>
      <h2>Welcome back</h2>
      <p>Sign in with a locally generated demo account.</p>
      {error&&<div role="alert" className="sign-error">{error}</div>}
      <form onSubmit={submit}>
        <label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" placeholder="student@example.test" required/>
        <label htmlFor="password">Password</label><input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required/>
        <button disabled={busy}>{busy?"Signing in…":"Sign in →"}</button>
      </form>
      <aside><strong>Synthetic cases only.</strong> Not for clinical decisions or real patient records. The server prints newly generated demo credentials at startup.</aside>
    </div></section>
    <style>{`
    .sign-shell{min-height:100vh;display:grid;grid-template-columns:1.1fr .9fr;background:#f4f7f8}
    .sign-story{min-height:100vh;padding:44px clamp(28px,6vw,92px);display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(ellipse at 90% 30%,#234c56 0%,transparent 48%),linear-gradient(150deg,#132a3b,#0d3442);color:#f2f8f7}
    .sign-brand{display:flex;gap:12px;align-items:center;font-size:20px;font-weight:800;letter-spacing:.05em}.sign-brand span:last-child{color:#7ad8c0;font-size:12px}.sign-mark{background:#e3f7ef;color:#15564e;padding:8px 12px;border-radius:12px}
    .sign-kicker{font-size:10px;letter-spacing:.16em;font-weight:700;color:#98e0cf}.sign-kicker.dark{color:#15594c}
    .sign-content h1{font-size:clamp(35px,4.8vw,68px);font-weight:650;letter-spacing:-.045em;line-height:1.05;margin:20px 0}.sign-content p{max-width:530px;font-size:18px;color:#c1dde0;line-height:1.65}
    .sign-cards{display:flex;gap:8px;flex-wrap:wrap;margin-top:28px}.sign-cards span{font-size:12px;padding:9px 12px;border:1px solid #577981;border-radius:8px;color:#d7eeee}
    .sign-foot{font-size:12px;color:#a0c5cb;margin-top:28px}.sign-form{display:grid;place-items:center;padding:28px}.sign-panel{max-width:440px;width:100%;padding:36px;background:white;border:1px solid #dce7e8;border-radius:20px;box-shadow:0 20px 50px #183a4510}
    .sign-panel h2{font-size:32px;letter-spacing:-.04em;font-weight:700;margin:10px 0 4px}.sign-panel p{font-size:14px;color:#55717b;margin-bottom:24px}.sign-panel form{display:grid;gap:10px}.sign-panel label{font-size:13px;font-weight:600}.sign-panel input{padding:12px;border:1px solid #cbdadd;border-radius:9px;margin-bottom:6px;width:100%}.sign-panel button{padding:13px;border-radius:9px;background:#136b5c;color:white;font-weight:700}.sign-panel button:disabled{opacity:.6}.sign-panel aside{margin-top:24px;border-left:3px solid #79bba9;padding-left:14px;font-size:12px;color:#526d76;line-height:1.5}.sign-error{background:#fdf1f2;color:#9d2929;padding:12px;border-radius:8px;margin-bottom:10px}
    @media(max-width:760px){.sign-shell{grid-template-columns:1fr}.sign-story{min-height:unset;padding:28px;gap:36px}.sign-content h1{font-size:38px}.sign-content p{font-size:15px}.sign-form{padding:20px}.sign-panel{padding:24px}}
    `}</style>
  </main>
}
