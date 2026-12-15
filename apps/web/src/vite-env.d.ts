/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set only on a hosted build whose API lives at another address. */
  readonly VITE_SOCKET_URL?: string;
}
