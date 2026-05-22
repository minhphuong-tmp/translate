# Translate AI - Shopify Translation App

Translate AI is a Shopify embedded app and Theme App Extension that helps merchants manage store languages and translate Shopify content with AI. The app syncs translatable resources from Shopify, stores translation data in Firestore, and provides an admin interface for reviewing, editing, and saving translations back to Shopify.

## Screenshots

### Translation overview

![Translation overview](docs/screenshots/translation-overview.png)

### Translation detail

![Translation detail](docs/screenshots/translation-detail.png)

## Main Features

- Manage Shopify store locales: view, add, publish/unpublish, and delete languages.
- Sync Shopify translatable resources to Firestore.
- Display translation progress by locale and resource group.
- View and edit translation details for products, collections, pages, blogs, theme content, and store content.
- Auto-translate selected content using an AI translation API.
- Save translated content back to Shopify through the Admin GraphQL API.
- Preserve Shopify Liquid tags and HTML structure during AI translation.
- Process large Shopify data sets through Bulk Operation and background jobs.
- Provide a customer-facing language switcher through Shopify Theme App Extension / storefront script.

## Tech Stack

### Frontend

- React 18
- Vite
- Shopify Polaris
- Shopify App Bridge
- React Router
- React Hooks and Context API
- SCSS/Sass

### Backend

- Node.js 22
- Firebase Cloud Functions v2
- Koa.js / Koa Router
- Firebase Admin SDK
- Firestore
- Google Cloud Pub/Sub
- Google Cloud Tasks
- Cloud Scheduler

### Shopify & AI Integration

- Shopify Admin API
- Shopify GraphQL API
- Shopify Bulk Operation API
- Shopify Webhooks
- Shopify OAuth
- Shopify Theme App Extension
- Liquid
- Groq API / LLM translation

### Tooling

- Shopify CLI
- Firebase CLI
- Yarn Workspaces
- ESBuild
- ESLint / Prettier
- Jest

## Project Structure

```txt
.
├── packages
│   ├── assets        # React embedded admin app
│   ├── functions     # Firebase Functions backend, API, services, repositories
│   └── scripttag     # Customer-facing storefront script
├── extensions
│   └── theme-extension # Shopify Theme App Extension
├── firestore-indexes # Firestore index generator and split scripts
├── firestore.rules
├── firebase.json
└── shopify.app.toml
```

## Core Modules

### Admin App

The embedded admin app is located in `packages/assets`. It contains pages for translation overview, translation details, custom translation, and settings. The UI is built with Shopify Polaris and communicates with the backend through custom API hooks.

### Firebase Functions API

The backend is located in `packages/functions`. It exposes APIs for:

- Translation overview and details
- Auto translation
- Saving translations
- Locale management
- Syncing Shopify resources
- Custom translation management
- Shopify OAuth and webhooks

### Background Processing

Large sync tasks are processed asynchronously using Cloud Tasks, Pub/Sub, and Shopify Bulk Operation. This helps avoid request timeouts and keeps Shopify API usage under control.

### Storefront Script / Theme Extension

The storefront part is located in `packages/scripttag` and `extensions/theme-extension`. It is responsible for injecting customer-facing translation functionality into the Shopify storefront.

## Installation

### Prerequisites

- Node.js 22
- Yarn 4
- Firebase CLI
- Shopify CLI
- Firebase project
- Shopify Partner account and Shopify app
- Groq API key for AI translation

### 1. Install dependencies

```bash
yarn install
```

### 2. Select Firebase project

```bash
firebase use --add
```

### 3. Configure backend environment

Create `packages/functions/.env` from `packages/functions/.env.example` and update the values:

```dotenv
SHOPIFY_API_KEY=<Shopify API Key>
SHOPIFY_SECRET=<Shopify Secret>
SHOPIFY_FIREBASE_API_KEY=<Firebase API Key>
SHOPIFY_SCOPES=read_themes,write_translations,read_translations,read_locales,write_locales
SHOPIFY_ACCESS_TOKEN_KEY=avada-apps-access-token
APP_ENV=development
APP_BASE_URL=<Your app base URL>
GROQ_API_KEY=<Groq API Key>
```

### 4. Configure frontend environment

Create `packages/assets/.env.development` from `packages/assets/.env.example`:

```dotenv
VITE_SHOPIFY_API_KEY=<Shopify API Key>
VITE_FIREBASE_API_KEY=<Firebase API Key>
VITE_FIREBASE_AUTH_DOMAIN=<Firebase Auth Domain>
VITE_FIREBASE_PROJECT_ID=<Firebase Project ID>
VITE_FIREBASE_STORAGE_BUCKET=<Firebase Storage Bucket>
VITE_FIREBASE_APP_ID=<Firebase App ID>
VITE_FIREBASE_MEASUREMENT_ID=<Firebase Measurement ID>
```

### 5. Deploy Firestore rules and indexes

```bash
firebase deploy --only firestore
```

## Development

Run Shopify app development server:

```bash
yarn dev
```

Run Firebase Functions locally:

```bash
GOOGLE_APPLICATION_CREDENTIALS=<path-to-service-account.json> firebase serve
```

Or run the configured emulator script:

```bash
yarn emulators
```

## Build

Build frontend and backend packages:

```bash
yarn predeploy
```

## Deployment

Deploy Firebase services:

```bash
yarn deploy
```

Deploy Shopify app and extension:

```bash
yarn deploy-shopify
```

## Useful Commands

```bash
# Start Shopify development mode
yarn dev

# Start Firebase emulators
yarn emulators

# Build Firestore indexes
yarn firestore:build

# Split Firestore indexes
yarn firestore:split

# Fix lint issues
yarn eslint-fix

# View Firebase function logs
yarn logs
```

## Notes

This project was built as a side project for learning and practicing Shopify app development, Firebase serverless architecture, Firestore data modeling, Shopify GraphQL/Bulk Operation, and AI translation integration.
