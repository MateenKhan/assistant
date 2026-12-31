# Host the public demo

The demo is a static site. It needs no provider secrets, service credentials or database.

## Release checklist

- [ ] Before merging, open **Build and package Assistant** in the pull request checks. It builds the site and library, checks the repository rules, previews the npm package and prepares four downloads. Pull requests have no deployment or publishing step.
- [ ] Merge once. In [Actions](https://github.com/MateenKhan/assistant/actions), check **Publish to npm** for the new version. That workflow runs the unit suite before publishing. If it fails for a temporary network issue, re-run the failed job.
- [ ] Deploy the static site below. The plugin directories are optional.

## Coolify with Railpack

1. Create an application from this repository on the main branch. Choose Railpack and static output.
2. Set the base directory to `/` and publish directory to `/apps/demo/dist`.
3. Install with `pnpm install --frozen-lockfile`. Build with `pnpm build`. Use Node 24 at build time. No runtime start command is needed.
4. Set the HTTPS domain for the site. Ensure DNS points to this deployment and its origin certificate covers the hostname. Keep strict TLS verification enabled.
5. Serve real files and directories first. Send unknown app paths to `/index.html` for the interactive examples. Check `/try/`, `/guides/`, `/providers.html`, `/llms.txt` and `/sitemap.xml` before sharing the domain.

## Use prebuilt files

Open **Build demo and plugin** in Actions and select the merged commit. Under **Artifacts**, download `assistant-site` for hosting. Publish only the contents of that ZIP. The other three downloads are `react-chat`, `next-chat` and `jugaaadi-assistant-plugin`. Each starter runs with `npm install` and `npm run dev` in its extracted folder. Keep the source repository and all environment files outside the web root. The old SSH deployment is available only through an explicit manual run.

## Plugin distribution

The build produces a separate ZIP for the [OpenAI plugin portal](https://platform.openai.com/plugins). It contains one integration skill, listing metadata, a logo and the licence. For Claude Code, use the [GitHub installation instructions](../plugins/jugaaadi-assistant/README.md). An official Claude listing requires [directory review](https://claude.ai/directory/manage/new/plugin). Neither registry submission is automated.
