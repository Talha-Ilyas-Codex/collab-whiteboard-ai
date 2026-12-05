import { useState } from "react";
import { addRecentRoom, generateRoomCode, getRecentRooms, isValidRoomCode, normalizeRoomCode } from "../lib/rooms";
import { loadUser } from "../lib/user";

interface Props {
  initialCode?: string;
  onEnter(name: string, code: string): void;
}

export function Landing({ initialCode = "", onEnter }: Props) {
  const [name, setName] = useState(loadUser()?.name ?? "");
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState("");
  const recent = getRecentRooms();

  const needName = () => {
    if (!name.trim()) {
      setError("Enter your name so others can see who you are.");
      return false;
    }
    return true;
  };

  const create = () => {
    if (!needName()) return;
    const c = generateRoomCode();
    addRecentRoom(c);
    onEnter(name, c);
  };

  const join = (value: string) => {
    if (!needName()) return;
    const c = normalizeRoomCode(value);
    if (!isValidRoomCode(c)) {
      setError("Room codes look like ABC-123. Check the code and try again.");
      return;
    }
    addRecentRoom(c);
    onEnter(name, c);
  };

  return (
    <main className="landing">
      <section className="landing-main">
        <div className="landing-brand">
          <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--accent)" />
            <path d="M9 22c3-9 6-12 8-9s3 5 6-4" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Inkboard</span>
        </div>
        <h1>A shared board that tidies itself</h1>
        <p className="landing-lead">Sketch and stick notes together in real time. When it gets messy, let AI sort it into clusters, a flowchart, or a project plan.</p>

        <form
          className="card landing-form"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <label className="field-label" htmlFor="name">Your name</label>
          <input
            id="name"
            className="input"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            maxLength={24}
            autoComplete="nickname"
            autoFocus
            placeholder="Your name"
          />
          <button type="submit" className="btn btn-primary btn-wide">Create a new board</button>
        </form>

        <form
          className="card landing-form"
          onSubmit={(e) => {
            e.preventDefault();
            join(code);
          }}
        >
          <label className="field-label" htmlFor="code">Join with a room code</label>
          <div className="join-row">
            <input
              id="code"
              className="input input-code"
              value={code}
              onChange={(e) => {
                setCode(normalizeRoomCode(e.target.value));
                setError("");
              }}
              list="recent-rooms"
              autoComplete="off"
              spellCheck={false}
              placeholder="ABC-123"
            />
            <datalist id="recent-rooms">
              {recent.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            <button type="submit" className="btn btn-secondary">Join</button>
          </div>
          {recent.length > 0 && (
            <div className="recent">
              <span>Recent</span>
              {recent.map((r) => (
                <button type="button" key={r} className="chip" onClick={() => join(r)}>
                  {r}
                </button>
              ))}
            </div>
          )}
        </form>
        {error && <p className="msg msg-error" role="alert">{error}</p>}
      </section>

      <section className="landing-art" aria-hidden="true">
        <div className="art-board">
          <div className="art-frame art-frame-a"><b>Onboarding</b></div>
          <div className="art-note n1">Welcome email is too long</div>
          <div className="art-note n2">Add a progress checklist</div>
          <div className="art-note n3">Pricing page questions</div>
          <div className="art-note n4">Track drop-off per step</div>
          <svg className="art-arrow" viewBox="0 0 120 60"><path d="M4 8C50 8 70 52 112 50" fill="none" stroke="#1A2133" strokeWidth="2.5" strokeLinecap="round" /><polygon points="112,50 100,42 100,57" fill="#1A2133" /></svg>
          <div className="art-cursor c1"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 3l14 7-6 2-2 6z" fill="#E5484D" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg><span style={{ background: "#E5484D" }}>Sam</span></div>
          <div className="art-cursor c2"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 3l14 7-6 2-2 6z" fill="#1F9D6B" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg><span style={{ background: "#1F9D6B" }}>Alex</span></div>
        </div>
      </section>
    </main>
  );
}
