# Threadform Studio Admin

The admin workspace is a standalone Next.js application. It uses TypeScript,
Tailwind CSS and Lucide icons.

## Development

From the repository root, run `npm install` and then
`npm run dev --workspace=@apparel/admin`. Open
[http://localhost:3001/admin](http://localhost:3001/admin).
The catalog and production settings require the API and database to be running.
Other workspace sections currently use browser-local preview data.

The user directory also requires migration
`apps/api/src/db/migrations/008_user_directory.sql`, after the earlier profile
migration. Archiving a directory record preserves the user and their related
records. It does not change account access.

## Code checks

Run these commands from the repository root.

| Command                                           | Purpose                         |
| ------------------------------------------------- | ------------------------------- |
| `npm run lint --workspace=@apparel/admin`         | Check ESLint and Next.js rules  |
| `npm run format --workspace=@apparel/admin`       | Format source and configuration |
| `npm run format:check --workspace=@apparel/admin` | Check formatting                |
| `npm run typecheck --workspace=@apparel/admin`    | Check TypeScript                |
| `npm run check --workspace=@apparel/admin`        | Run all three checks            |
| `npm run build --workspace=@apparel/admin`        | Create a production build       |

## Conventions

- Keep routes in `src/app` and feature components in `src/features/admin`.
- Use typed props and shared icon names from `admin-icons`.
- Use `adminRequest` for JSON API calls and handle loading and error states.
- Keep shared presentation in `admin-ui` and feature-specific UI in its feature module.
- Keep styling in the existing Tailwind-based stylesheets and preserve the workspace theme.
