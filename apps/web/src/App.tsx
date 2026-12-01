import { FormEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import {
  ChatMessage,
  CollectedPokemon,
  PokemonCatalogEntry,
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
type Language = "fr" | "en";

const COPY = {
  fr: {
    loading: "Chargement de votre carnet…",
    home: "Shiny Hunt accueil",
    authFailure: "Connexion impossible.",
    oddsDescription: "Taux de rencontre, par exemple 1/256",
    community: "Rejoindre la communauté",
    heroEyebrow: "LE COMPTEUR DES DRESSEURS",
    heroTitle: "La patience",
    heroTitleEmphasis: "brille toujours.",
    heroText: "Chaque rencontre vous rapproche peut-être de l’exceptionnel. Suivez votre chasse, échangez avec d’autres dresseurs et soyez là quand un chromatique apparaît.",
    startHunt: "Commencer ma chasse",
    heroProof: "Une aventure à partager, rencontre après rencontre.",
    newStart: "UN NOUVEAU DÉPART",
    yourShiny: "Votre shiny ?",
    almostThere: "Presque là !",
    forTrainers: "01 — POUR LES DRESSEURS",
    intro: "Un espace pensé pour vivre ensemble",
    introEmphasis: "la plus belle des apparitions.",
    everyStep: "Chaque pas compte.",
    everyStepText: "Un compteur simple pour suivre votre série de rencontres, avec vos propres taux de chance.",
    neverAlone: "Jamais seul dans l’herbe.",
    neverAloneText: "Dix salons pour partager vos méthodes, vos espoirs et vos meilleures histoires.",
    newsSpreads: "La nouvelle se propage.",
    newsSpreadsText: "Une trouvaille chromatique est annoncée à toute la communauté, en direct.",
    nextAdventure: "VOTRE PROCHAINE AVENTURE",
    nextShiny: "Le prochain éclat pourrait être le vôtre.",
    joinCommunity: "Créez votre compte et retrouvez votre communauté de chasseurs.",
    login: "Connexion",
    register: "Créer un compte",
    trainerName: "Nom de dresseur",
    yourNickname: "Votre pseudo",
    password: "Mot de passe",
    passwordMin: "10 caractères minimum",
    yourPassword: "Votre mot de passe",
    createAccount: "Créer mon compte",
    signIn: "Me connecter",
    passwordPrivacy: "Votre mot de passe est stocké sous forme de hash sécurisé.",
    footerTagline: "Créé par et pour les chasseurs de chromatiques.",
    oneEncounter: "Une rencontre à la fois.",
    huntBook: "VOTRE CARNET DE CHASSE",
    dashboardTitle: "Votre shiny est",
    dashboardEmphasis: "presque là !",
    eachEncounter: "Chaque rencontre a son importance.",
    logout: "Déconnexion",
    myHunt: "01 / MA CHASSE",
    encounters: "Rencontres",
    reset: "↺ Remettre à zéro",
    encountersDone: "RENCONTRES EFFECTUÉES",
    removeEncounter: "Enlever une rencontre",
    addFive: "Ajouter cinq rencontres",
    addEncounter: "+1 rencontre",
    encounterOdds: "Taux de rencontre",
    custom: "personnalisé",
    oddsPresets: "Taux prédéfinis",
    chanceFound: "Chance d’en avoir déjà trouvé un",
    theoretical: (count: string) => `Estimation théorique après ${count} rencontres indépendantes.`,
    foundPrompt: "Vous l’avez trouvé ?",
    pokemonPlaceholder: "Nom du Pokémon chromatique",
    celebrate: "Célébrer ✦",
    invalidInput: "Vérifiez les informations saisies.",
    findFailed: "Impossible d'enregistrer la trouvaille.",
    findSuccess: (name: string) => `Félicitations pour ${name} ! La communauté est prévenue.`,
    communityPanel: "02 / LA COMMUNAUTÉ",
    latestFinds: "Derniers éclats",
    live: "EN DIRECT",
    communityDescription: "Les trouvailles de tous les dresseurs, annoncées en temps réel.",
    emptyFinds: "Le prochain éclat sera annoncé ici. À vous d’écrire la première histoire !",
    myProfile: "Mon profil",
    backToHunt: "Retour au carnet",
    profileTitle: "Mon Pokédex",
    profileDescription: "Chaque case représente un Pokémon. Sélectionnez-en un pour l’ajouter ou le retirer de votre collection.",
    generation: (number: number, region: string) => `Génération ${number} — ${region}`,
    collected: "Dans votre collection",
    notCollected: "Pas encore obtenu",
    collectionCount: (count: number, total: number) => `${count} / ${total} Pokémon`,
    collectionSearch: "Rechercher un Pokémon",
    addToCollection: "Ajouter à ma collection",
    collectionEmpty: "Votre collection est vide. Recherchez un Pokémon pour commencer !",
    collectionError: "Impossible de charger votre collection.",
    catalogError: "Le catalogue Pokémon est indisponible.",
    baseCamp: "04 / LE CAMP DE BASE",
    trainerChat: "Le salon des dresseurs",
    connected: "Connecté",
    reconnecting: "Reconnexion…",
    rooms: "Salons de discussion",
    chatReconnectError: "Connexion au chat interrompue.",
    loadingOlder: "Chargement…",
    olderMessages: "Charger les messages précédents",
    chatPrompt: "Lancez la conversation dans",
    yourMessage: "Votre message",
    messagePlaceholder: "Écrivez un message…",
    send: "Envoyer",
    dashFooter: "SHINYHUNT — UNE RENCONTRE À LA FOIS",
    goodHunt: (name: string) => `Bonne chasse, ${name} ✧`,
    language: "Langue",
    themeDark: "sombre",
    themeLight: "clair",
    french: "Français",
    english: "English",
    general: "Général",
    beginners: "Débutants",
    redBlue: "Rouge & Bleu",
    goldSilver: "Or & Argent",
    rubySapphire: "Rubis & Saphir",
    diamondPearl: "Diamant & Perle",
    blackWhite: "Noir & Blanc",
    xy: "XY",
    scarletViolet: "Écarlate & Violet",
    help: "Conseils & entraide"
  },
  en: {
    loading: "Loading your journal…",
    home: "Shiny Hunt home",
    authFailure: "Unable to sign in.",
    oddsDescription: "Encounter odds, for example 1/256",
    community: "Join the community",
    heroEyebrow: "THE TRAINERS' COUNTER",
    heroTitle: "Patience",
    heroTitleEmphasis: "always shines.",
    heroText: "Every encounter might bring you closer to something exceptional. Track your hunt, chat with other trainers, and be there when a shiny appears.",
    startHunt: "Start my hunt",
    heroProof: "An adventure to share, one encounter at a time.",
    newStart: "A NEW BEGINNING",
    yourShiny: "Your shiny?",
    almostThere: "Almost there!",
    forTrainers: "01 — FOR TRAINERS",
    intro: "A space to experience together",
    introEmphasis: "the most wonderful encounter.",
    everyStep: "Every step counts.",
    everyStepText: "A simple counter to track your encounters, with your own odds.",
    neverAlone: "Never hunt alone.",
    neverAloneText: "Ten chat rooms to share your methods, hopes, and best stories.",
    newsSpreads: "Spread the news.",
    newsSpreadsText: "A shiny find is announced to the whole community in real time.",
    nextAdventure: "YOUR NEXT ADVENTURE",
    nextShiny: "The next sparkle could be yours.",
    joinCommunity: "Create an account and meet your hunting community.",
    login: "Log in",
    register: "Create account",
    trainerName: "Trainer name",
    yourNickname: "Your nickname",
    password: "Password",
    passwordMin: "At least 10 characters",
    yourPassword: "Your password",
    createAccount: "Create my account",
    signIn: "Log in",
    passwordPrivacy: "Your password is stored as a secure hash.",
    footerTagline: "Made by and for shiny hunters.",
    oneEncounter: "One encounter at a time.",
    huntBook: "YOUR HUNT JOURNAL",
    dashboardTitle: "Your shiny is",
    dashboardEmphasis: "almost here!",
    eachEncounter: "Every encounter matters.",
    logout: "Log out",
    myHunt: "01 / MY HUNT",
    encounters: "Encounters",
    reset: "↺ Reset",
    encountersDone: "ENCOUNTERS COMPLETED",
    removeEncounter: "Remove one encounter",
    addFive: "Add five encounters",
    addEncounter: "+1 encounter",
    encounterOdds: "Encounter odds",
    custom: "custom",
    oddsPresets: "Presets",
    chanceFound: "Chance of having found one",
    theoretical: (count: string) => `Theoretical estimate after ${count} independent encounters.`,
    foundPrompt: "Did you find it?",
    pokemonPlaceholder: "Shiny Pokémon name",
    celebrate: "Celebrate ✦",
    invalidInput: "Please check your entries.",
    findFailed: "Could not record this find.",
    findSuccess: (name: string) => `Congratulations on ${name}! The community has been notified.`,
    communityPanel: "02 / THE COMMUNITY",
    latestFinds: "Latest finds",
    live: "LIVE",
    communityDescription: "Finds from all trainers, announced in real time.",
    emptyFinds: "The next sparkle will appear here. Write the first story!",
    myProfile: "My profile",
    backToHunt: "Back to journal",
    profileTitle: "My Pokédex",
    profileDescription: "Each tile represents a Pokémon. Select one to add it to or remove it from your collection.",
    generation: (number: number, region: string) => `Generation ${number} — ${region}`,
    collected: "In your collection",
    notCollected: "Not collected yet",
    collectionCount: (count: number, total: number) => `${count} / ${total} Pokémon`,
    collectionSearch: "Search for a Pokémon",
    addToCollection: "Add to my collection",
    collectionEmpty: "Your collection is empty. Search for a Pokémon to get started!",
    collectionError: "Could not load your collection.",
    catalogError: "The Pokémon catalog is unavailable.",
    baseCamp: "04 / BASE CAMP",
    trainerChat: "Trainers' chat",
    connected: "Connected",
    reconnecting: "Reconnecting…",
    rooms: "Chat rooms",
    chatReconnectError: "Chat connection interrupted.",
    loadingOlder: "Loading…",
    olderMessages: "Load older messages",
    chatPrompt: "Start chatting in",
    yourMessage: "Your message",
    messagePlaceholder: "Write a message…",
    send: "Send",
    dashFooter: "SHINYHUNT — ONE ENCOUNTER AT A TIME",
    goodHunt: (name: string) => `Happy hunting, ${name} ✧`,
    language: "Language",
    themeDark: "dark",
    themeLight: "light",
    french: "Français",
    english: "English",
    general: "General",
    beginners: "Beginners",
    redBlue: "Red & Blue",
    goldSilver: "Gold & Silver",
    rubySapphire: "Ruby & Sapphire",
    diamondPearl: "Diamond & Pearl",
    blackWhite: "Black & White",
    xy: "XY",
    scarletViolet: "Scarlet & Violet",
    help: "Tips & help"
  }
} as const;

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authError, setAuthError] = useState("");
  const [language, setLanguage] = useState<Language>(() =>
    localStorage.getItem("shinyhunt-language") === "en" ? "en" : "fr"
  );
  const t = COPY[language];
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem("shinyhunt-theme") === "dark" ? "dark" : "light"
  );

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem("shinyhunt-language", language);
  }, [language]);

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
      setAuthError(t.invalidInput);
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
      if (!response.ok) throw new Error(result.message ?? t.authFailure);
      setUser(result.user);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : t.authFailure);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
  };

  const toggleTheme = () => {
    setTheme((current) => current === "light" ? "dark" : "light");
  };

  if (checkingSession) return <main className="loading">{t.loading}</main>;
  if (user) {
    return <HuntDashboard user={user} language={language} setLanguage={setLanguage} onLogout={logout} theme={theme} onToggleTheme={toggleTheme} />;
  }

  return (
    <main className="landing" id="home">
      <header className="topbar">
        <a className="brand" href="#home" aria-label={t.home}>
          <span className="brand-ball">✦</span> shiny<span>hunt</span>
        </a>
        <div className="top-actions">
          <a className="top-link" href="#connexion">{t.community} <span>↗</span></a>
          <LanguageToggle language={language} setLanguage={setLanguage} label={t.language} />
          <ThemeToggle theme={theme} onToggle={toggleTheme} language={language} />
        </div>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="live-dot" /> {t.heroEyebrow}</p>
          <h1>{t.heroTitle}<br /><em>{t.heroTitleEmphasis}</em></h1>
          <p className="hero-lede">{t.heroText}</p>
          <a className="button button-dark" href="#connexion">{t.startHunt} <span>→</span></a>
          <div className="hero-proof"><span className="avatar-stack">✦ ✧ ✦</span> {t.heroProof}</div>
        </div>
        <div className="hero-art" aria-label="Illustration d'une étoile brillante">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="sparkle sparkle-a">✦</div><div className="sparkle sparkle-b">✧</div>
          <div className="shiny-orb"><span>✦</span></div>
          <div className="art-caption"><span className="live-dot" /> {t.newStart}</div>
          <div className="art-card"><span className="art-card-icon">✧</span><div><b>{t.yourShiny}</b><small>{t.almostThere}</small></div></div>
        </div>
      </section>
      <section className="intro-strip">
        <span className="strip-number">{t.forTrainers}</span>
        <p>{t.intro} <strong>{t.introEmphasis}</strong></p>
        <span className="strip-star">✳</span>
      </section>
      <section className="features">
        <article><span className="feature-mark mark-red">↗</span><h2>{t.everyStep}</h2><p>{t.everyStepText}</p></article>
        <article><span className="feature-mark mark-pink">✦</span><h2>{t.neverAlone}</h2><p>{t.neverAloneText}</p></article>
        <article><span className="feature-mark mark-green">◉</span><h2>{t.newsSpreads}</h2><p>{t.newsSpreadsText}</p></article>
      </section>
      <section className="auth-section" id="connexion">
        <div>
          <p className="eyebrow">{t.nextAdventure}</p>
          <h2>{t.nextShiny}</h2>
          <p>{t.joinCommunity}</p>
        </div>
        <form className="auth-card" onSubmit={authenticate}>
          <div className="auth-tabs">
            <button type="button" className={authMode === "login" ? "selected" : ""} onClick={() => setAuthMode("login")}>{t.login}</button>
            <button type="button" className={authMode === "register" ? "selected" : ""} onClick={() => setAuthMode("register")}>{t.register}</button>
          </div>
          <label>{t.trainerName}<input name="username" autoComplete="username" minLength={3} maxLength={24} placeholder={t.yourNickname} required /></label>
          <label>{t.password}<input name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength={authMode === "register" ? 10 : 1} maxLength={72} placeholder={authMode === "register" ? t.passwordMin : t.yourPassword} required /></label>
          {authError && <p className="form-error" role="alert">{authError}</p>}
          <button className="button button-dark button-wide" type="submit">{authMode === "register" ? t.createAccount : t.signIn} <span>→</span></button>
          <small className="privacy-note">{t.passwordPrivacy}</small>
        </form>
      </section>
      <footer className="footer"><a className="brand" href="#home"><span className="brand-ball">✦</span> shiny<span>hunt</span></a><span>{t.footerTagline}</span><span>{t.oneEncounter}</span></footer>
    </main>
  );
}

function HuntDashboard({
  user,
  language,
  setLanguage,
  onLogout,
  theme,
  onToggleTheme
}: {
  user: User;
  language: Language;
  setLanguage: (language: Language) => void;
  onLogout: () => void;
  theme: Theme;
  onToggleTheme: () => void;
}) {
  const t = COPY[language];
  const locale = language === "fr" ? "fr-FR" : "en-US";
  const [activePage, setActivePage] = useState<"hunt" | "profile">("hunt");
  const [count, setCount] = useState(0);
  const [odds, setOdds] = useState("1/8192");
  const [pokemonName, setPokemonName] = useState("");
  const [selectedFindPokemon, setSelectedFindPokemon] = useState<PokemonCatalogEntry | null>(null);
  const [notifications, setNotifications] = useState<ShinyNotification[]>([]);
  const [findError, setFindError] = useState("");
  const [findSuccess, setFindSuccess] = useState("");
  const [catalog, setCatalog] = useState<PokemonCatalogEntry[]>([]);
  const [catalogUnavailable, setCatalogUnavailable] = useState(false);
  const [collection, setCollection] = useState<CollectedPokemon[]>([]);
  const [collectionError, setCollectionError] = useState("");
  const [collectionLoadError, setCollectionLoadError] = useState(false);
  const [selectedCollectionPokemon, setSelectedCollectionPokemon] = useState<PokemonCatalogEntry | null>(null);
  const [collectionSearch, setCollectionSearch] = useState("");
  const [savingPokemon, setSavingPokemon] = useState(false);
  const cursor = useRef("0");
  const probability = calculateProbability(count, odds);

  useEffect(() => {
    fetch("/api/pokemon/catalog", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result: PokemonCatalogEntry[] = await response.json();
        setCatalog(result);
      })
      .catch(() => setCatalogUnavailable(true));
    fetch("/api/pokemon/collection", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setCollection(await response.json());
      })
      .catch(() => setCollectionLoadError(true));
  }, []);

  useEffect(() => {
    if (selectedFindPokemon) setPokemonName(selectedFindPokemon.names[language]);
    if (selectedCollectionPokemon) setCollectionSearch(selectedCollectionPokemon.names[language]);
  }, [language, selectedCollectionPokemon, selectedFindPokemon]);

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
    if (!selectedFindPokemon) {
      setFindError(t.invalidInput);
      return;
    }
    const payload = {
      pokemonName,
      pokemonId: selectedFindPokemon.id,
      encounters: count,
      oddsNumerator: Number(numeratorText),
      oddsDenominator: Number(denominatorText)
    };
    const parsed = findShinySchema.safeParse(payload);
    if (!parsed.success) {
      setFindError(parsed.error.issues[0]?.message ?? t.invalidInput);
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
      const foundPokemon = selectedFindPokemon;
      setCollection((current) => current.some((item) => item.pokemonId === foundPokemon.id)
        ? current
        : [{ pokemonId: foundPokemon.id, caughtAt: new Date().toISOString() }, ...current]);
      setFindSuccess(t.findSuccess(parsed.data.pokemonName));
      setPokemonName("");
      setSelectedFindPokemon(null);
      setCount(0);
    } catch (error) {
      setFindError(error instanceof Error ? error.message : t.findFailed);
    }
  };

  const addPokemon = async (pokemon = selectedCollectionPokemon) => {
    if (!pokemon) return;
    setSavingPokemon(true);
    setCollectionError("");
    try {
      const response = await fetch("/api/pokemon/collection", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pokemonId: pokemon.id })
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.message ?? t.collectionError);
      }
      const added: CollectedPokemon = await response.json();
      setCollection((current) => [
        added,
        ...current.filter((item) => item.pokemonId !== added.pokemonId)
      ]);
      setSelectedCollectionPokemon((current) => current?.id === pokemon.id ? null : current);
      setCollectionSearch((current) => selectedCollectionPokemon?.id === pokemon.id ? "" : current);
    } catch (error) {
      setCollectionError(error instanceof Error ? error.message : t.collectionError);
    } finally {
      setSavingPokemon(false);
    }
  };

  const removePokemon = async (pokemonId: number) => {
    setCollectionError("");
    try {
      const response = await fetch(`/api/pokemon/collection/${pokemonId}`, {
        method: "DELETE",
        credentials: "include"
      });
      if (!response.ok) throw new Error(t.collectionError);
      setCollection((current) => current.filter((item) => item.pokemonId !== pokemonId));
    } catch (error) {
      setCollectionError(error instanceof Error ? error.message : t.collectionError);
    }
  };

  const localizedName = (pokemon: PokemonCatalogEntry) => pokemon.names[language];

  if (activePage === "profile") {
    const generationRegions = language === "fr"
      ? ["Kanto", "Johto", "Hoenn", "Sinnoh", "Unys", "Kalos", "Alola", "Galar", "Paldea"]
      : ["Kanto", "Johto", "Hoenn", "Sinnoh", "Unova", "Kalos", "Alola", "Galar", "Paldea"];
    const generations = Array.from({ length: 9 }, (_, index) => {
      const generation = index + 1;
      return {
        generation,
        region: generationRegions[index],
        pokemon: catalog.filter((pokemon) => pokemon.generation === generation)
      };
    });
    const collectedIds = new Set(collection.map((item) => item.pokemonId));
    return (
      <main className="dashboard profile-page">
        <header className="dash-header">
          <a className="brand" href="#hunt" onClick={(event) => { event.preventDefault(); setActivePage("hunt"); }}><span className="brand-ball">✦</span> shiny<span>hunt</span></a>
          <div className="account-menu">
            <span>{user.username}</span>
            <LanguageToggle language={language} setLanguage={setLanguage} label={t.language} />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} language={language} />
            <button onClick={onLogout}>{t.logout}</button>
          </div>
        </header>
        <div className="profile-heading">
          <div>
            <p className="eyebrow"><span className="live-dot" /> {t.myProfile.toLocaleUpperCase(locale)}</p>
            <h1>{t.profileTitle}</h1>
            <p className="profile-description">{t.profileDescription}</p>
          </div>
          <div className="profile-actions">
            <span className="collection-count">{t.collectionCount(collection.length, catalog.length || 1025)}</span>
            <button className="profile-back" type="button" onClick={() => setActivePage("hunt")}>← {t.backToHunt}</button>
          </div>
        </div>
        <div className="collection-add profile-search">
          <PokemonAutocomplete
            id="collection-pokemon"
            value={collectionSearch}
            onChange={(value) => { setCollectionSearch(value); setSelectedCollectionPokemon(null); }}
            onSelect={(pokemon) => { setCollectionSearch(localizedName(pokemon)); setSelectedCollectionPokemon(pokemon); }}
            catalog={catalog.filter((pokemon) => !collectedIds.has(pokemon.id))}
            language={language}
            placeholder={t.collectionSearch}
          />
          <button className="button button-dark" type="button" onClick={() => void addPokemon()} disabled={!selectedCollectionPokemon || savingPokemon}>
            {savingPokemon ? "…" : t.addToCollection}
          </button>
        </div>
        {catalogUnavailable && <p className="form-error" role="alert">{t.catalogError}</p>}
        {collectionError && <p className="form-error" role="alert">{collectionError}</p>}
        {collectionLoadError && <p className="form-error" role="alert">{t.collectionError}</p>}
        <div className="generation-list">
          {generations.map(({ generation, region, pokemon }) => (
            <section className="generation-section" key={generation}>
              <header className="generation-heading">
                <h2>{t.generation(generation, region)}</h2>
                <span>{t.collectionCount(pokemon.filter((entry) => collectedIds.has(entry.id)).length, pokemon.length)}</span>
              </header>
              <div className="pokedex-grid">
                {pokemon.map((entry) => {
                  const isCollected = collectedIds.has(entry.id);
                  const name = localizedName(entry);
                  const sprite = isCollected ? entry.shinySprite ?? entry.sprite : entry.sprite;
                  return (
                    <button
                      type="button"
                      key={entry.id}
                      className={`pokedex-cell ${isCollected ? "collected" : ""}`}
                      title={`${name} — ${isCollected ? t.collected : t.notCollected}`}
                      aria-label={`${name}, ${isCollected ? t.collected : t.notCollected}`}
                      aria-pressed={isCollected}
                      disabled={savingPokemon}
                      onClick={() => void (isCollected ? removePokemon(entry.id) : addPokemon(entry))}
                    >
                      {sprite
                        ? <img src={sprite} alt="" loading="lazy" />
                        : <span className="pokedex-placeholder">✧</span>}
                      <span className="pokedex-number">#{String(entry.id).padStart(4, "0")}</span>
                      <span className="pokedex-name">{name}</span>
                      {isCollected && <span className="pokedex-check" aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <footer className="dash-footer"><span>{t.dashFooter}</span><span>{t.goodHunt(user.username)}</span></footer>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header className="dash-header">
        <a className="brand" href="#hunt" onClick={(event) => { event.preventDefault(); setActivePage("hunt"); }}><span className="brand-ball">✦</span> shiny<span>hunt</span></a>
        <div className="account-menu"><span className="user-badge">✧</span><span>{language === "fr" ? "Salut" : "Hi"}, <b>{user.username}</b></span><button type="button" onClick={() => setActivePage("profile")}>{t.myProfile}</button><LanguageToggle language={language} setLanguage={setLanguage} label={t.language} /><ThemeToggle theme={theme} onToggle={onToggleTheme} language={language} /><button onClick={onLogout}>{t.logout}</button></div>
      </header>
      <div className="dash-heading"><div><p className="eyebrow"><span className="live-dot" /> {t.huntBook}</p><h1>{t.dashboardTitle}<br /><em>{t.dashboardEmphasis}</em></h1></div><div className="date-stamp">✳ <span>{t.eachEncounter}</span></div></div>
      <div className="dashboard-grid">
        <section className="panel hunt-panel">
          <div className="panel-heading"><div><span className="section-index">{t.myHunt}</span><h2>{t.encounters}</h2></div><button className="reset-button" onClick={() => setCount(0)}>{t.reset}</button></div>
          <div className="counter-display"><span className="counter-value">{count.toLocaleString(locale)}</span><span className="counter-label">{t.encountersDone}</span></div>
          <div className="counter-controls">
            <button aria-label={t.removeEncounter} onClick={() => setCount((value) => Math.max(0, value - 1))}>−1</button>
            <button className="count-main" onClick={() => setCount((value) => value + 1)}>{t.addEncounter}</button>
            <button aria-label={t.addFive} onClick={() => setCount((value) => value + 5)}>+5</button>
          </div>
          <div className="odds-row">
            <label htmlFor="odds">{t.encounterOdds}</label>
            <div className="odds-controls">
              <div className="odds-input-group">
                <input id="odds" value={odds} onChange={(event) => setOdds(event.target.value)} aria-label={t.oddsDescription} />
                <span>{t.custom}</span>
              </div>
              <div className="odds-presets" aria-label={t.oddsPresets}>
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
          <div className="probability"><div><span>{t.chanceFound}</span><b>{probability === null ? "—" : `${probability.toFixed(2)} %`}</b></div><div className="progress-track"><div style={{ width: `${Math.min(probability ?? 0, 100)}%` }} /></div><small>{t.theoretical(count.toLocaleString(locale))}</small></div>
          <form className="found-form" onSubmit={validateFind}>
            <label htmlFor="pokemon">{t.foundPrompt}</label>
            <div className="found-input">
              <PokemonAutocomplete
                id="pokemon"
                value={pokemonName}
                onChange={(value) => { setPokemonName(value); setSelectedFindPokemon(null); }}
                onSelect={(pokemon) => { setPokemonName(localizedName(pokemon)); setSelectedFindPokemon(pokemon); }}
                catalog={catalog}
                language={language}
                placeholder={t.pokemonPlaceholder}
              />
              <button className="button button-dark" type="submit">{t.celebrate}</button>
            </div>
            {catalogUnavailable && <p className="form-error" role="alert">{t.catalogError}</p>}
            {findError && <p className="form-error" role="alert">{findError}</p>}
            {findSuccess && <p className="success-message" role="status">{findSuccess}</p>}
          </form>
        </section>
        <section className="panel notification-panel">
          <div className="panel-heading"><div><span className="section-index">{t.communityPanel}</span><h2>{t.latestFinds} <span className="live-indicator"><i /> {t.live}</span></h2></div></div>
          <p className="panel-description">{t.communityDescription}</p>
          <div className="notifications">
            {notifications.length === 0 && <div className="empty-state"><span>✧</span><p>{t.emptyFinds}</p></div>}
            {[...notifications].reverse().map((notification) => <article className="notification-item" key={notification.id}><span className="notif-star">✦</span><div><b>{notification.username}</b> {language === "fr" ? "a trouvé" : "found"} <strong>{notification.pokemonId ? catalog.find((pokemon) => pokemon.id === notification.pokemonId)?.names[language] ?? notification.pokemonName : notification.pokemonName}</strong><small>{notification.encounters.toLocaleString(locale)} {language === "fr" ? "rencontres" : "encounters"} · {notification.oddsNumerator}/{notification.oddsDenominator} · {formatDate(notification.createdAt, locale)}</small></div></article>)}
          </div>
        </section>
        <ChatPanel language={language} />
      </div>
      <footer className="dash-footer"><span>{t.dashFooter}</span><span>{t.goodHunt(user.username)}</span></footer>
    </main>
  );
}

function PokemonAutocomplete({
  id,
  value,
  onChange,
  onSelect,
  catalog,
  language,
  placeholder
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (pokemon: PokemonCatalogEntry) => void;
  catalog: PokemonCatalogEntry[];
  language: Language;
  placeholder: string;
}) {
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const normalizedQuery = normalizePokemonName(value);
  const suggestions = normalizedQuery
    ? catalog.filter((pokemon) =>
      Object.values(pokemon.names).some((name) => normalizePokemonName(name).includes(normalizedQuery))
    ).slice(0, 8)
    : catalog.slice(0, 8);
  const selectSuggestion = (pokemon: PokemonCatalogEntry) => {
    onSelect(pokemon);
    setFocused(false);
    setActiveIndex(-1);
  };

  return (
    <div className="pokemon-autocomplete">
      <input
        id={id}
        value={value}
        onChange={(event) => { onChange(event.target.value); setActiveIndex(-1); }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && suggestions.length) {
            event.preventDefault();
            setActiveIndex((current) => Math.min(current + 1, suggestions.length - 1));
          } else if (event.key === "ArrowUp" && suggestions.length) {
            event.preventDefault();
            setActiveIndex((current) => Math.max(current - 1, 0));
          } else if (event.key === "Enter" && activeIndex >= 0) {
            event.preventDefault();
            selectSuggestion(suggestions[activeIndex]);
          } else if (event.key === "Escape") {
            setFocused(false);
            setActiveIndex(-1);
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={focused && suggestions.length > 0}
        aria-controls={`${id}-suggestions`}
        aria-activedescendant={activeIndex >= 0 ? `${id}-option-${suggestions[activeIndex]?.id}` : undefined}
        required
      />
      {focused && suggestions.length > 0 && (
        <ul className="pokemon-suggestions" id={`${id}-suggestions`} role="listbox">
          {suggestions.map((pokemon, index) => (
            <li
              id={`${id}-option-${pokemon.id}`}
              className={index === activeIndex ? "active" : ""}
              key={pokemon.id}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectSuggestion(pokemon)}
            >
              {pokemon.sprite ? <img src={pokemon.sprite} alt="" loading="lazy" /> : <span className="collection-sprite">✧</span>}
              <span>{pokemon.names[language]}</span>
              <small>#{String(pokemon.id).padStart(4, "0")}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function normalizePokemonName(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}

function ChatPanel({ language }: { language: Language }) {
  const t = COPY[language];
  const locale = language === "fr" ? "fr-FR" : "en-US";
  const roomNames: Record<string, string> = {
    general: t.general,
    debutants: t.beginners,
    "pokemon-rouge-bleu": t.redBlue,
    "pokemon-or-argent": t.goldSilver,
    "pokemon-rubis-saphir": t.rubySapphire,
    "pokemon-diamant-perle": t.diamondPearl,
    "pokemon-noir-blanc": t.blackWhite,
    "pokemon-xy": t.xy,
    "pokemon-ecarlate-violet": t.scarletViolet,
    entraide: t.help
  };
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
      setChatError(t.chatReconnectError);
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
  }, [roomId, t.chatReconnectError]);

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
      setChatError(parsed.error.issues[0]?.message ?? (language === "fr" ? "Message invalide." : "Invalid message."));
      return;
    }
    setChatError("");
    socketRef.current?.emit("chat:message", parsed.data);
    setContent("");
  }, [content, language, roomId]);

  return (
    <section className="panel chat-panel">
      <div className="panel-heading"><div><span className="section-index">{t.baseCamp}</span><h2>{t.trainerChat}</h2></div><span className={`connection-status ${connected ? "online" : ""}`}><i /> {connected ? t.connected : t.reconnecting}</span></div>
      <div className="chat-layout">
        <nav className="room-list" aria-label={t.rooms}>{ROOM_LIST.map((room) => <button key={room.id} className={roomId === room.id ? "active" : ""} onClick={() => changeRoom(room.id)}><span>✧</span>{roomNames[room.id]}</button>)}</nav>
        <div className="chat-area">
          <div className="message-list" aria-live="polite" ref={messageListRef}>
            {hasOlderMessages && <button className="load-older" onClick={loadOlderMessages} disabled={loadingOlder}>{loadingOlder ? t.loadingOlder : t.olderMessages}</button>}
            {messages.length === 0 && <div className="chat-empty">{t.chatPrompt} <b>{roomNames[roomId]}</b>.</div>}
            {messages.map((message) => <article className="chat-message" key={message.id}><span className="message-avatar">{message.author.slice(0, 1).toUpperCase()}</span><div><div className="message-meta"><b>{message.author}</b><time>{new Date(message.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</time></div><p>{message.content}</p></div></article>)}
            <div ref={bottomRef} />
          </div>
          {chatError && <p className="chat-error" role="alert">{chatError}</p>}
          <form className="chat-compose" onSubmit={send}><input aria-label={t.yourMessage} value={content} onChange={(event) => setContent(event.target.value)} placeholder={t.messagePlaceholder} maxLength={1000} /><button aria-label={t.send} disabled={!connected || !content.trim()}>{t.send} <span>↑</span></button></form>
        </div>
      </div>
    </section>
  );
}

function LanguageToggle({
  language,
  setLanguage,
  label
}: {
  language: Language;
  setLanguage: (language: Language) => void;
  label: string;
}) {
  const t = COPY[language];
  return (
    <button
      className="language-toggle"
      type="button"
      aria-label={`${label}: ${language === "fr" ? t.english : t.french}`}
      title={`${label}: ${language === "fr" ? t.english : t.french}`}
      onClick={() => setLanguage(language === "fr" ? "en" : "fr")}
    >
      <span aria-hidden="true">◎</span>
      <span className={language === "fr" ? "selected-language" : ""}>FR</span>
      <span aria-hidden="true">/</span>
      <span className={language === "en" ? "selected-language" : ""}>EN</span>
    </button>
  );
}

function ThemeToggle({ theme, onToggle, language }: { theme: Theme; onToggle: () => void; language: Language }) {
  const nextTheme = theme === "light" ? "dark" : "light";
  const t = COPY[language];
  return (
    <button
      className="theme-toggle"
      type="button"
      aria-pressed={theme === "dark"}
      aria-label={language === "fr" ? `Activer le mode ${nextTheme === "dark" ? t.themeDark : t.themeLight}` : `Enable ${nextTheme} mode`}
      title={language === "fr"
        ? `Activer le mode ${nextTheme === "dark" ? t.themeDark : t.themeLight}`
        : `Enable ${nextTheme} mode`}
      onClick={onToggle}
    >
      <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
      <span className="theme-toggle-label">{language === "fr"
        ? `Mode ${theme === "light" ? t.themeDark : t.themeLight}`
        : `${theme === "light" ? "Dark" : "Light"} mode`}</span>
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

function formatDate(value: string, locale: string) {
  return new Date(value).toLocaleString(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
