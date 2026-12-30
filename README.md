# DocuSense UI

DocuSense lets you upload a PDF, ask a question and check the answer against a cited passage. Sign in with Google to see the documents in your workspace.

## Run locally

1. Start the [DocuSense API](https://github.com/VINITH1805/DocuSense-API) and its Python indexing worker. The API repository's **START_HERE.md** covers the database, Google sign-in and worker setup. New uploads need a running indexer before you can ask questions.
2. Choose a Node.js version supported by [package.json](package.json), such as Node.js 22.12 or later in the 22.x series.
3. From the UI repository root, run these commands.

   ```sh
   npm ci
   npm start
   ```

4. Open [http://localhost:4200](http://localhost:4200) and select **Sign in with Google**.

The development server forwards `/api` requests to `http://localhost:5260` through [proxy.conf.json](proxy.conf.json). If you change the API port, update the proxy target and the registered Google callback URL, then restart the development server. Keep credentials in the backend configuration.

## Upload a PDF and check an answer

1. Open **Documents**. Select **Choose file** or drop one PDF into the upload area. You can also download the [sample archive guide](public/demo/archive-guide.pdf) from this page.
2. Select **Upload PDF**. The file must be nonempty and no larger than 5,000,000 bytes. A public demo may restrict uploads to approved samples.
3. Wait for **Ready**. While the page is open, it refreshes the list every five seconds when documents are **Uploading** or **Processing**. If indexing fails, the document card shows the reason.
4. Select **Ask document**, enter a question and select **Ask**. For the sample guide, try “When is the practice archive checked?”
5. If the answer includes a quote, select **Read cited passage** to check the extracted text and page number. If the passages do not support an answer, the app shows **Insufficient evidence**.

Use a PDF with selectable text. Password-protected PDFs and files with no extractable text cannot be indexed. Gemini processes extracted text during indexing and receives your question and selected passages when you ask. Use public or synthetic material for the demo.

## Work with your documents

- Filter **Documents** by filename. Each link uses a document ID, so files with identical names stay separate.
- In **Ask archive**, choose **Open document** and use **Find** to search the extracted text. Use **Previous** and **Next** to browse matches. This reader uses text matching. The API also provides a separate semantic search endpoint.
- To remove a completed or failed upload with a stored original, select **Delete document** and confirm. This permanently removes the original and its passages. If cleanup is incomplete, refresh the list and select **Retry deletion**.
- Open the account menu and select **Sign out** to end your session.

## Development

The UI uses Angular 21, TypeScript, Angular Material, RxJS and Vitest. Browser requests use the authenticated session. [public/_redirects](public/_redirects) contains the hosted API and Google callback routes.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the dependencies recorded in the lockfile |
| `npm start` | Start the development server |
| `npm run build` | Build the application |
| `npm test` | Run the unit tests once |
