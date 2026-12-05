import { useState } from "react";
import { Landing } from "./pages/Landing";
import { BoardPage } from "./pages/BoardPage";
import { useRoute, roomHash } from "./lib/router";
import { addRecentRoom } from "./lib/rooms";
import { loadUser, saveUser, type User } from "./lib/user";

export default function App() {
  const { route, navigate } = useRoute();
  const [user, setUser] = useState<User | null>(loadUser);

  if (route.name === "room" && user) {
    addRecentRoom(route.code);
    return <BoardPage key={route.code} code={route.code} user={user} onLeave={() => navigate("#/")} />;
  }

  return (
    <Landing
      initialCode={route.name === "room" ? route.code : ""}
      onEnter={(name, code) => {
        setUser(saveUser(name));
        navigate(roomHash(code));
      }}
    />
  );
}
