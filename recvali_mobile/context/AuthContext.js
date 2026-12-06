import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  // Sign in function to update the token and user state
  const signIn = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
  };

  // Sign out function to clear the token and user state
  const signOut = () => {
    setToken(null);
    setUser(null);
  };

  // Check if the user is authenticated based on the presence of a token
  return (
    <AuthContext.Provider
      value={{ token, user, signIn, signOut, isAuthenticated: !!token }}
    >
      {children}
    </AuthContext.Provider>
  );
}
// Custom hook to use the AuthContext
export const useAuth = () => useContext(AuthContext);