// Central place for backend configuration.
// Override via a `.env` file at the WildBook root: VITE_API_URL=https://api.example.com
export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://127.0.0.1:8000';
