/**
 * Public registration is available in local development. A production build
 * disables it unless the build explicitly sets VITE_ALLOW_PUBLIC_REGISTRATION=true.
 */
const configured = import.meta.env.VITE_ALLOW_PUBLIC_REGISTRATION;

export const publicRegistrationEnabled =
  configured === undefined ? import.meta.env.DEV : configured === 'true';
