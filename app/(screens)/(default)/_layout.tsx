import { Stack } from "expo-router";
import { useAuth } from "@/contexts/auth-context";

export default function DefaultLayout() {
  const { user } = useAuth();
  const requiresPassword = user?.user_session.required_password === 1;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!user || requiresPassword}>
        <Stack.Screen name="login" />
        <Stack.Screen name="forgot" />
      </Stack.Protected>
      <Stack.Protected guard={!user || !requiresPassword}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(pages)" />
      </Stack.Protected>
    </Stack>
  );
}
