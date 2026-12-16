# PhyExDB App

## Setup

Make sure to install dependencies, ideally use `npm ci` to install the exact versions specified in `package-lock.json`:

```bash
npm ci
```

Only use `npm install` if you want to update the dependencies or add new ones.

For the file upload to work, you also need to install `ffmpeg` on your system. In the Docker container, `ffmpeg` is already installed.

### Environment Variables

Create a `.env`, `.env.test` and `.env.development` file in the root directory of the project. Fill them with the values of the `.env.example` file.

In the `.env` file change `localhost` in the `DATABASE_URL` to `db` for the docker container to work correctly.

### 2FA cookie signing key

Production servers (including Docker and `npm run preview`) need a private
`TWOFA_COOKIE_SECRET` at **runtime**, not at build time. Generate a separate key
for each environment:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set the output as `TWOFA_COOKIE_SECRET` in your deployment's secret store or
local Docker Compose `.env`. For `npm run preview`, set it in the shell or
`.env.development`. Never commit it. All replicas of one deployment must use
the same key. Startup rejects missing keys, keys shorter than 32 characters,
single-character repetitions and the old public example. Replace that example
before upgrading. Rotating the key requires users to verify again and invalidates
pending 2FA setup and recovery-code displays, not enrolled authenticators.

`npm run dev` (including Playwright's dev server) uses a temporary random key
if no valid key is configured. Restarting that server then invalidates its 2FA
cookies. Vitest generates its own key for each run.

The session-bound 2FA proof lasts at most 12 hours. The sealed setup state and
the temporary copy of regenerated recovery codes each expire after 15 minutes.
This does not expire saved recovery codes. Verification, app changes, recovery
code generation and setup confirmation share a limit of 10 attempts per account
per 60-second window, including successful requests. PostgreSQL tracks the window
across sessions and replicas. A blocked request returns HTTP 429 with
`Retry-After: 60` and does not extend the window.

Run `npm run test:e2e:2fa` for the [mandatory 2FA browser tests](./tests/2fa.md).

### Database

Before running the application, you need to create the database. The migrations are run automatically on the server start.

Usernames are case-sensitive and unique. When the username index is added to an
existing database, the oldest account keeps each duplicated name; later accounts
receive the next free numeric suffix (for example, `Name-2`).

The role migration renames `MODERATOR` to `EDITOR` without changing account
permissions. When switching to this branch, regenerate Prisma Client and restart
the development server so its role enum matches the database.

Start the development database with:

```bash
docker compose -f docker-compose.development.yml up -d
```

To revert the development database to the initial state, delete the docker container:

```bash
docker compose -f docker-compose.development.yml down
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
npm run dev
```

### Two-factor authentication in development

`npm run dev` skips 2FA setup and verification by default. You still need to sign in, and account roles and permissions are unchanged. The bypass does not issue a 2FA verification cookie or change the account's 2FA settings.

New environment files copied from `.env.example` include a commented 2FA option. On `npm run dev`, the [predev script](./scripts/ensure-dev-2fa-option.mjs) also adds it to existing `.env.development` files if the option is missing, without changing an existing value.

To test the real setup, login challenge, or recovery-code flow, uncomment this line in `.env.development` and restart the dev server:

```dotenv
DEV_REQUIRE_2FA=true
```

Use a local test account. To return to the default development behavior, comment the line out again or set it to `false`, then restart. Production builds always require 2FA; neither this flag nor the old `TWOFA_ENABLED` variable can turn it off.

The policy lives in [the server's 2FA utility](./server/utils/twofa.ts). [Session validation](./server/utils/auth.ts) applies it to protected requests, the [2FA status endpoint](./server/api/2fa/status.get.ts) tells the UI whether to prompt, and the [2FA API guard](./server/utils/twoFaHandler.ts) disables setup and other 2FA operations while the bypass is active.

## Production

Build the application locally for production:

```bash
npm run build
```

Locally preview production build:

```bash
npm run preview
```

### Docker

Alternatively, you can build the application in a Docker container:

```bash
docker build -t phyexdb .
```

To run the docker container with the production docker compose file change the `APP_IMAGE` in the `.env` to `phyexdb` and run:

```bash
docker compose up -d
```

The `-d` flag is optional and runs the container in detached mode, to see the logs remove this flag.

#### Production Database

The production database is not reverted when stopping the container to prevent data loss. To delete the database, run:

```bash
docker compose down -v
```

The `-v` flag deletes the volumes, which contain the database data and the public data files (e.g. uploaded images).

### GitHub Action Builds

The application is built and deployed to GitHub Packages on every push to the `main` branch. The image is tagged with `latest` and can be pulled from GitHub Packages. On every push to a pull request, the image is tagged with `pr-[PR-number]` and can be pulled from GitHub Packages.

To use one of these images, set the `APP_TAG` in the `.env` file to `latest` or `pr-[PR-number]`. Make sure to not set the `APP_IMAGE` in the `.env`, so the default value is used, and the image is pulled from GitHub Packages. You can then run the docker compose commands as described above. Make sure to have the `.env` file in the root directory of the project and run the migrations and seed in the docker container.

## API Documentation

The API is documented with OpenAPI. You can view the documentation by running the development server and visiting `http://localhost:3000/_scalar`.

To add additional routes, set the `openAPI` value of `defineRouteMeta` in the respective route file.

## Running Tests

The entire Test Suite can be run with:

```bash
npm run test
```

For the tests to run, a `.env.test` file must be present. For details see above. Also, the database must be running, since the integration and end-to-end tests require it.

The Test Suite is divided into Unit, and End-to-End tests. You can run each of them separately with:

```bash
npm run test:unit
npm run test:e2e # Requires seeded and migrated database to be running
```

When running Unit Tests, you can also generate a coverage report with:

```bash
npm run test:unit:coverage
```

The coverage report will be generated in the `coverage` directory. You can view the report by opening the `index.html` file in your browser.

## Linting

The project uses ESLint for linting. You can run the linter with:

```bash
npm run lint
```

To automatically fix linting errors, run:

```bash
npm run lint:fix
```

Make sure to fix all linting errors before committing your changes. Otherwise, the CI pipeline will fail.

## Development Setup

For development, we recommend using Visual Studio Code. The project contains a `.vscode` directory with recommended extensions.

To enable format on save, add the following to your `settings.json`:

```json
"editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
},
```

## Software Stack

- Fullstack framework: nuxt
- Authentication: betterAuth
- Tests: vitest, playwright
- Validation: zod
- Backend:
    - Logger: winston
    - ORM: prisma
    - Files: nuxt-file-storage
    - Mail: vue-email, nodemailer
- Frontend:
    - UI: shadcn-vue, tailwindcss, heroicons
    - Editor: nuxt-tiptap-editor
    - Form-validation: vee-validate
