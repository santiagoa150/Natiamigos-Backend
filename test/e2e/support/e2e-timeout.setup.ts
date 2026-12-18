// Starting the API and hashing passwords with Argon2 take longer than Jest's default 5 seconds on slow machines.
jest.setTimeout(30_000);
