# DocuSense UI

DocuSense is an Angular application for asking questions about indexed PDFs. Sign in with Google, choose a document, and ask a question. When the API returns a citation, the answer view shows the supporting quote and page so you can check it against the original.

## Features

- Browse the indexed documents available to the signed-in account.
- Ask questions about a specific document or use **Find passages** to inspect the matching text directly.
- Open a specific document using its document ID, including when multiple documents have the same filename.
- Sign out to end the session.

## Run locally

1. Install a Node.js version supported by this project's package.json. Node.js 22.12 or later in the 22.x series is one supported choice.
2. Start the [DocuSense API](https://github.com/VINITH1805/DocuSense-API) using its configured development profile. Google sign-in, document access, and AI requests are handled by that backend.
3. In the folder containing angular.json and package-lock.json, run:

   ```sh
   npm ci
   npm start
   ```

4. Open **http://localhost:4200** and select **Sign in with Google**. To try a question, open **Documents** and choose an indexed PDF associated with your account.

The Angular development server forwards /api requests using proxy.conf.json. The default API target is **http://localhost:5260**. If the backend runs on another port, update the proxy target, confirm the backend's registered Google callback uses that port, and restart the development server. Keep service credentials in the backend configuration.

## Project commands

| Command | Purpose |
| --- | --- |
| npm start | Start the Angular development server |
| npm run build | Build the application |
| npm test | Run the unit tests once |

## Tech stack

Angular 21, TypeScript, Angular Material, RxJS, and Vitest. The frontend calls the ASP.NET Core API using the authenticated browser session.

## Current scope

The UI supports sign-in, document browsing, passage search, and cited answers. The API supports private PDF uploads. A dedicated browser upload screen is planned for a later milestone.
