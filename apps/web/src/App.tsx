import { FormEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import {
  ChatMessage,
  ROOM_LIST,
  ShinyNotification,
  chatMessageSchema,
  findShinySchema,
  loginSchema,
  registerSchema
} from "@shiny/shared";

interface User {
  id: string;
  username: string;
}

type AuthMode = "login" | "register";
type Theme = "light" | "dark";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authError, setAuthError] = useState("");
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem("shinyhunt-theme") === "dark" ? "dark" : "light"
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("shinyhunt-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "dark" ? "#111214" : "#ffffff"
    );
  }, [theme]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (response) => {
        if (response.ok) setUser((await response.json()).user);
      })
      .catch(() => setAuthError("Le serveur est momentanément inaccessible."))
      .finally(() => setCheckingSession(false));
  }, []);

  const authenticate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");
    const formData = new FormData(event.currentTarget);
    const raw = { username: formData.get("username"), password: formData.get("password") };
    const schema = authMode === "register" ? registerSchema : loginSchema;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message ?? "Vérifiez les informations saisies.");
      return;
    }

    try {
      const response = await fetch(`/api/auth/${authMode === "register" ? "register" : "login"}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Connexion impossible.");
      setUser(result.user);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Connexion impossible.");
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
  };

  const toggleTheme = () => {
    setTheme((current) => current === "light" ? "dark" : "light");
  };

  if (checkingSession) return <main className="loading">Chargement de votre carnet…</main>;
  if (user) {
    return <HuntDashboard user={user} onLogout={logout} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <main className="landing">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Shiny Hunt accueil">
          <span className="brand-ball">✦</span> shiny<span>hunt</span>
        </a>
        <div className="top-actions">
          <a className="top-link" href="#connexion">Rejoindre la communauté <span>↗</span></a>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="live-dot" /> LE COMPTEUR DES DRESSEURS</p>
          <h1>La patience<br />brille <em>toujours.</em></h1>
          <p className="hero-lede">
            Chaque rencontre vous rapproche peut-être de l’exceptionnel. Suivez votre chasse,
            échangez avec d’autres dresseurs et soyez là quand un chromatique apparaît.
          </p>
          <a className="button button-dark" href="#connexion">Commencer ma chasse <span>→</span></a>
          <div className="hero-proof"><span className="avatar-stack">✦ ✧ ✦</span> Une aventure à partager, rencontre après rencontre.</div>
        </div>
        <div className="hero-art" aria-label="Illustration d'une étoile brillante">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="sparkle sparkle-a">✦</div><div className="sparkle sparkle-b">✧</div>
          <div className="shiny-orb"><span>✦</span></div>
          <div className="art-caption"><span className="live-dot" /> UN NOUVEAU DÉPART</div>
          <div className="art-card"><span className="art-card-icon">✧</span><div><b>Votre shiny ?</b><small>Presque là !</small></div></div>
        </div>
      </section>
      <section className="intro-strip">
        <span className="strip-number">01 — POUR LES DRESSEURS</span>
        <p>Un espace pensé pour vivre ensemble <strong>la plus belle des apparitions.</strong></p>
        <span className="strip-star">✳</span>
      </section>
      <section className="features">
        <article><span className="feature-mark mark-red">↗</span><h2>Chaque pas compte.</h2><p>Un compteur simple pour suivre votre série de rencontres, avec vos propres taux de chance.</p></article>
        <article><span className="feature-mark mark-pink">✦</span><h2>Jamais seul dans l’herbe.</h2><p>Dix salons pour partager vos méthodes, vos espoirs et vos meilleures histoires.</p></article>
        <article><span className="feature-mark mark-green">◉</span><h2>La nouvelle se propage.</h2><p>Une trouvaille chromatique est annoncée à toute la communauté, en direct.</p></article>
      </section>
      <section className="auth-section" id="connexion">
        <div>
          <p className="eyebrow">VOTRE PROCHAINE AVENTURE</p>
          <h2>Le prochain éclat<br />pourrait être le vôtre.</h2>
          <p>Créez votre compte et retrouvez votre communauté de chasseurs.</p>
        </div>
        <form className="auth-card" onSubmit={authenticate}>
          <div className="auth-tabs">
            <button type="button" className={authMode === "login" ? "selected" : ""} onClick={() => setAuthMode("login")}>Connexion</button>
            <button type="button" className={authMode === "register" ? "selected" : ""} onClick={() => setAuthMode("register")}>Créer un compte</button>
          </div>
          <label>Nom de dresseur<input name="username" autoComplete="username" minLength={3} maxLength={24} placeholder="Votre pseudo" required /></label>
          <label>Mot de passe<input name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength={authMode === "register" ? 10 : 1} maxLength={72} placeholder={authMode === "register" ? "10 caractères minimum" : "Votre mot de passe"} required /></label>
          {authError && <p className="form-error" role="alert">{authError}</p>}
          <button className="button button-dark button-wide" type="submit">{authMode === "register" ? "Créer mon compte" : "Me connecter"} <span>→</span></button>
          <small className="privacy-note">Votre mot de passe est stocké sous forme de hash sécurisé.</small>
        </form>
      </section>
      <footer className="footer"><a className="brand" href="#"><span className="brand-ball">✦</span> shiny<span>hunt</span></a><span>Créé par et pour les chasseurs de chromatiques.</span><span>Une rencontre à la fois.</span></footer>
    </main>
  );
}

function HuntDashboard({
  user,
  onLogout,
  theme,
  onToggleTheme
}: {
  user: User;
  onLogout: () => void;
  theme: Theme;
  onToggleTheme: () => void;
}) {
  const [count, setCount] = useState(0);
  const [odds, setOdds] = useState("1/8192");
  const [pokemonName, setPokemonName] = useState("");
  const [notifications, setNotifications] = useState<ShinyNotification[]>([]);
  const [findError, setFindError] = useState("");
  const [findSuccess, setFindSuccess] = useState("");
  const cursor = useRef("0");
  const probability = calculateProbability(count, odds);

  useEffect(() => {
    const controller = new AbortController();
    const listen = async () => {
      while (!controller.signal.aborted) {
        try {
          const response = await fetch(`/api/hunts/updates?after=${cursor.current}`, {
            credentials: "include",
            signal: controller.signal
          });
          if (response.status === 401) return;
          if (!response.ok) throw new Error("Échec du long polling.");
          const result: { notifications: ShinyNotification[] } = await response.json();
          if (result.notifications.length) {
            setNotifications((current) => {
              const known = new Set(current.map((item) => item.id));
              return [...current, ...result.notifications.filter((item) => !known.has(item.id))]
                .slice(-30);
            });
            cursor.current = result.notifications.reduce(
              (latest, item) => BigInt(item.id) > BigInt(latest) ? item.id : latest,
              cursor.current
            );
          }
        } catch {
          if (controller.signal.aborted) return;
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
    };
    void listen();
    return () => controller.abort();
  }, []);

  const validateFind = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFindError("");
    setFindSuccess("");
    const [numeratorText, denominatorText] = odds.split("/");
    const payload = {
      pokemonName,
      encounters: count,
      oddsNumerator: Number(numeratorText),
      oddsDenominator: Number(denominatorText)
    };
    const parsed = findShinySchema.safeParse(payload);
    if (!parsed.success) {
      setFindError(parsed.error.issues[0]?.message ?? "Vérifiez les informations saisies.");
      return;
    }
    try {
      const response = await fetch("/api/hunts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Impossible d'enregistrer la trouvaille.");
      setFindSuccess(`Félicitations pour ${parsed.data.pokemonName} ! La communauté est prévenue.`);
      setPokemonName("");
      setCount(0);
    } catch (error) {
      setFindError(error instanceof Error ? error.message : "Impossible d'enregistrer la trouvaille.");
    }
  };

  return (
    <main className="dashboard">
      <header className="dash-header">
        <a className="brand" href="#"><span className="brand-ball">✦</span> shiny<span>hunt</span></a>
        <div className="account-menu"><span className="user-badge">✧</span><span>Salut, <b>{user.username}</b></span><ThemeToggle theme={theme} onToggle={onToggleTheme} /><button onClick={onLogout}>Déconnexion</button></div>
      </header>
      <div className="dash-heading"><div><p className="eyebrow"><span className="live-dot" /> VOTRE CARNET DE CHASSE</p><h1>Votre shiny est<br /><em>presque là !</em></h1></div><div className="date-stamp">✳ <span>Chaque rencontre<br />a son importance.</span></div></div>
      <div className="dashboard-grid">
        <section className="panel hunt-panel">
          <div className="panel-heading"><div><span className="section-index">01 / MA CHASSE</span><h2>Rencontres</h2></div><button className="reset-button" onClick={() => setCount(0)}>↺ Remettre à zéro</button></div>
          <div className="counter-display"><span className="counter-value">{count.toLocaleString("fr-FR")}</span><span className="counter-label">RENCONTRES EFFECTUÉES</span></div>
          <div className="counter-controls">
            <button aria-label="Enlever une rencontre" onClick={() => setCount((value) => Math.max(0, value - 1))}>−1</button>
            <button className="count-main" onClick={() => setCount((value) => value + 1)}>+1 rencontre</button>
            <button aria-label="Ajouter cinq rencontres" onClick={() => setCount((value) => value + 5)}>+5</button>
          </div>
          <div className="odds-row">
            <label htmlFor="odds">Taux de rencontre</label>
            <div className="odds-controls">
              <div className="odds-input-group">
                <input id="odds" value={odds} onChange={(event) => setOdds(event.target.value)} aria-label="Taux de rencontre, par exemple 1/256" />
                <span>personnalisé</span>
              </div>
              <div className="odds-presets" aria-label="Taux prédéfinis">
                {["1/8192", "1/4096"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={odds === preset ? "selected" : ""}
                    aria-pressed={odds === preset}
                    onClick={() => setOdds(preset)}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="probability"><div><span>Chance d’en avoir déjà trouvé un</span><b>{probability === null ? "—" : `${probability.toFixed(2)} %`}</b></div><div className="progress-track"><div style={{ width: `${Math.min(probability ?? 0, 100)}%` }} /></div><small>Estimation théorique après {count.toLocaleString("fr-FR")} rencontres indépendantes.</small></div>
          <form className="found-form" onSubmit={validateFind}>
            <label htmlFor="pokemon">Vous l’avez trouvé ?</label>
            <div className="found-input"><input id="pokemon" value={pokemonName} onChange={(event) => setPokemonName(event.target.value)} placeholder="Nom du Pokémon chromatique" maxLength={60} required /><button className="button button-dark" type="submit">Célébrer ✦</button></div>
            {findError && <p className="form-error" role="alert">{findError}</p>}
            {findSuccess && <p className="success-message" role="status">{findSuccess}</p>}
          </form>
        </section>
        <section className="panel notification-panel">
          <div className="panel-heading"><div><span className="section-index">02 / LA COMMUNAUTÉ</span><h2>Derniers éclats <span className="live-indicator"><i /> EN DIRECT</span></h2></div></div>
          <p className="panel-description">Les trouvailles de tous les dresseurs, annoncées en temps réel.</p>
          <div className="notifications">
            {notifications.length === 0 && <div className="empty-state"><span>✧</span><p>Le prochain éclat sera annoncé ici.<br />À vous d’écrire la première histoire !</p></div>}
            {[...notifications].reverse().map((notification) => <article className="notification-item" key={notification.id}><span className="notif-star">✦</span><div><b>{notification.username}</b> a trouvé <strong>{notification.pokemonName}</strong><small>{notification.encounters.toLocaleString("fr-FR")} rencontres · {notification.oddsNumerator}/{notification.oddsDenominator} · {formatDate(notification.createdAt)}</small></div></article>)}
          </div>
        </section>
        <ChatPanel />
      </div>
      <footer className="dash-footer"><span>SHINYHUNT — UNE RENCONTRE À LA FOIS</span><span>Bonne chasse, {user.username} ✧</span></footer>
    </main>
  );
}

function ChatPanel() {
  const socketRef = useRef<Socket | null>(null);
  const [roomId, setRoomId] = useState<string>(ROOM_LIST[0].id);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [content, setContent] = useState("");
  const [connected, setConnected] = useState(false);
  const [chatError, setChatError] = useState("");
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const scrollSnapshot = useRef<{ top: number; height: number } | null>(null);
  const scrollRestore = useRef<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const socket = io({ withCredentials: true });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnected(true);
      socket.emit("chat:join", { roomId });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => {
      setConnected(false);
      setChatError("Connexion au chat interrompue.");
    });
    socket.on("chat:history", (history: { roomId: string; messages: ChatMessage[]; hasMore: boolean }) => {
      if (history.roomId === roomId) {
        setMessages((current) => mergeMessages(history.messages, current));
        setHasOlderMessages(history.hasMore);
      }
    });
    socket.on("chat:history:older", (history: { roomId: string; messages: ChatMessage[]; hasMore: boolean }) => {
      if (history.roomId === roomId) {
        scrollRestore.current = history.messages.length ? scrollSnapshot.current : null;
        scrollSnapshot.current = null;
        setMessages((current) => mergeMessages(history.messages, current));
        setHasOlderMessages(history.hasMore);
        setLoadingOlder(false);
      }
    });
    socket.on("chat:message", (message: ChatMessage) => {
      setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomId]);

  useLayoutEffect(() => {
    const snapshot = scrollRestore.current;
    if (snapshot && messageListRef.current) {
      messageListRef.current.scrollTop =
        snapshot.top + messageListRef.current.scrollHeight - snapshot.height;
      scrollRestore.current = null;
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const changeRoom = (nextRoom: string) => {
    setRoomId(nextRoom);
    setMessages([]);
    setChatError("");
    setHasOlderMessages(false);
    setLoadingOlder(false);
    socketRef.current?.emit("chat:join", { roomId: nextRoom });
  };

  const loadOlderMessages = () => {
    const beforeId = messages[0]?.id;
    if (!beforeId || !hasOlderMessages || loadingOlder) return;
    if (messageListRef.current) {
      scrollSnapshot.current = {
        top: messageListRef.current.scrollTop,
        height: messageListRef.current.scrollHeight
      };
    }
    setLoadingOlder(true);
    socketRef.current?.emit("chat:history:older", { roomId, beforeId });
  };

  const send = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = chatMessageSchema.safeParse({ roomId, content });
    if (!parsed.success) {
      setChatError(parsed.error.issues[0]?.message ?? "Message invalide.");
      return;
    }
    setChatError("");
    socketRef.current?.emit("chat:message", parsed.data);
    setContent("");
  }, [content, roomId]);

  return (
    <section className="panel chat-panel">
      <div className="panel-heading"><div><span className="section-index">03 / LE CAMP DE BASE</span><h2>Le salon des dresseurs</h2></div><span className={`connection-status ${connected ? "online" : ""}`}><i /> {connected ? "Connecté" : "Reconnexion…"}</span></div>
      <div className="chat-layout">
        <nav className="room-list" aria-label="Salons de discussion">{ROOM_LIST.map((room) => <button key={room.id} className={roomId === room.id ? "active" : ""} onClick={() => changeRoom(room.id)}><span>✧</span>{room.name}</button>)}</nav>
        <div className="chat-area">
          <div className="message-list" aria-live="polite" ref={messageListRef}>
            {hasOlderMessages && <button className="load-older" onClick={loadOlderMessages} disabled={loadingOlder}>{loadingOlder ? "Chargement…" : "Charger les messages précédents"}</button>}
            {messages.length === 0 && <div className="chat-empty">Lancez la conversation dans <b>{ROOM_LIST.find((room) => room.id === roomId)?.name}</b>.</div>}
            {messages.map((message) => <article className="chat-message" key={message.id}><span className="message-avatar">{message.author.slice(0, 1).toUpperCase()}</span><div><div className="message-meta"><b>{message.author}</b><time>{new Date(message.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time></div><p>{message.content}</p></div></article>)}
            <div ref={bottomRef} />
          </div>
          {chatError && <p className="chat-error" role="alert">{chatError}</p>}
          <form className="chat-compose" onSubmit={send}><input aria-label="Votre message" value={content} onChange={(event) => setContent(event.target.value)} placeholder="Écrivez un message…" maxLength={1000} /><button aria-label="Envoyer le message" disabled={!connected || !content.trim()}>Envoyer <span>↑</span></button></form>
        </div>
      </div>
    </section>
  );
}

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const nextTheme = theme === "light" ? "dark" : "light";
  return (
    <button
      className="theme-toggle"
      type="button"
      aria-pressed={theme === "dark"}
      aria-label={`Activer le mode ${nextTheme === "dark" ? "sombre" : "clair"}`}
      title={`Activer le mode ${nextTheme === "dark" ? "sombre" : "clair"}`}
      onClick={onToggle}
    >
      <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
      <span className="theme-toggle-label">{theme === "light" ? "Mode sombre" : "Mode clair"}</span>
    </button>
  );
}

function calculateProbability(encounters: number, odds: string): number | null {
  const match = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(odds);
  if (!match) return null;
  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  if (numerator <= 0 || denominator <= numerator || encounters < 0) return null;
  return (1 - (1 - numerator / denominator) ** encounters) * 100;
}

function mergeMessages(...groups: ChatMessage[][]): ChatMessage[] {
  const unique = new Map(groups.flat().map((message) => [message.id, message]));
  return [...unique.values()].sort((first, second) =>
    BigInt(first.id) < BigInt(second.id) ? -1 : BigInt(first.id) > BigInt(second.id) ? 1 : 0
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
