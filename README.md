# MYOB support assistant (RAG demo)

Next.js chat UI that retrieves MYOB help articles with **Algolia** (NeuralSearch-capable index) and grounds answers with **OpenAI**.

## Local development

```bash
npm install
cp .env.example .env.local
# Edit .env.local with your Algolia app credentials and OpenAI key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### End-to-end tests (Playwright)

```bash
npm run test:e2e
```

Runs a production build, serves on port 3001, and smoke-tests the home page, architecture modal, and chat controls.

## Deploy to Vercel (shareable link)

1. Push this repo to GitHub (see below if you don’t have a remote yet).
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import the GitHub repo.
3. Under **Environment Variables**, add the same names as in `.env.example` (production values from Algolia + OpenAI).
4. Deploy. Vercel will run `npm run build` and give you a URL like `https://<project>.vercel.app`.

**Security:** For a public URL, protect your OpenAI key (usage limits, rotating keys, or a small server-side proxy)—treat the deployed app as a demo.

## Create a GitHub repo and push (first time)

If the [GitHub CLI](https://cli.github.com/) is installed and you’re logged in (`gh auth login`):

```bash
cd /path/to/neuralsearch-content-use-case
git add -A
git status   # confirm .env.local is NOT listed
git commit -m "Initial commit: MYOB RAG demo"
gh repo create neuralsearch-content-use-case --public --source=. --remote=origin --push
```

Without `gh`, create an empty repo on GitHub (no README), then:

```bash
git remote add origin https://github.com/<your-username>/neuralsearch-content-use-case.git
git branch -M main
git push -u origin main
```
