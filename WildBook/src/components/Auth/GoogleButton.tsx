import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../../context/AuthContext';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

// Renders the "Sign in with Google" button. No-op if no client id is configured,
// so the rest of auth works without Google set up.
export default function GoogleButton({ onError }: { onError: (msg: string) => void }) {
  const { googleLogin, notifyAuthSuccess } = useAuth();
  if (!CLIENT_ID) return null;

  return (
    <GoogleOAuthProvider clientId={CLIENT_ID}>
      <GoogleLogin
        onSuccess={async (cred) => {
          if (!cred.credential) {
            onError('Google login failed');
            return;
          }
          try {
            await googleLogin(cred.credential);
            notifyAuthSuccess();
          } catch (err: any) {
            onError(err?.message || 'Google login failed');
          }
        }}
        onError={() => onError('Google login failed')}
        theme="filled_black"
        shape="pill"
        width="320"
      />
    </GoogleOAuthProvider>
  );
}
