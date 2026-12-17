/**
 * AuthErrorMessages contains the error messages used across the Auth domain.
 */
export const AuthErrorMessages = {
    invalidApiKey: (): string => 'The provided API key is not valid.',
    invalidCredentials: (): string => 'The provided email or password is not valid.',
    userInactive: (): string => 'The user is inactive, so it cannot sign in.',
    invalidRefreshToken: (): string => 'The provided refresh token is not valid or has expired.',
    invalidAccessToken: (): string => 'The provided access token is missing, not valid or has expired.',
    tooManyRequests: (): string => 'Too many attempts. Please wait a moment before trying again.',
};
