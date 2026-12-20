import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { TOKEN_KEY } from "../services/api.js";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem(TOKEN_KEY));

  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setUser(null); }, []);
  const refresh = useCallback(async () => {
    const { data } = await api.get("/profile");
    setUser(data.user);
    return data;
  }, []);

  useEffect(() => {
    if (localStorage.getItem(TOKEN_KEY)) refresh().catch(logout).finally(() => setLoading(false));
    window.addEventListener("sportiq:logout", logout);
    return () => window.removeEventListener("sportiq:logout", logout);
  }, [refresh, logout]);

  const authenticate = async (path, body) => {
    const { data } = await api.post(path, body);
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
  };

  return (
    <Ctx.Provider value={{ user, loading, refresh, logout, login: (b) => authenticate("/login", b), register: (b) => authenticate("/register", b) }}>
      {children}
    </Ctx.Provider>
  );
}
