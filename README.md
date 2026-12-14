DCIT323 Lab 5: Building an API with Node.js
The full instructions are in instructions.md. Start with Setup. Fill in every section below before the deadline, and keep these headings and the Name: and Student ID: labels as they are.

## Setup
Install dependencies with `npm install`, run `npm run typecheck` to verify TypeScript (`tsc --noEmit`), run `npm test` to execute the `node:test` integration test suite, and start the Express server from the project root (`C:\Users\QUAYTECH\dcit323-lab5`)[cite: 1].

Student
Name: Ewurama Nyarko Opoku-Kwabiah
Student ID: 22413639

What works
- Express 5 REST API (`src/express-app.ts`, `src/index-express.ts`) configured with CORS for `http://localhost:5173`, JSON body parsing, validation, and explicit status codes (`200`, `201`, `204`, `400`, `404`, `405`, `500`).
- Expense routes (`GET /health`, `GET /expenses` with `?month=` and `?category=` filters, `POST /expenses`, `GET /expenses/:id`, `PATCH /expenses/:id`, `DELETE /expenses/:id`, and `GET /summary`).
- Budget routes (`GET /budgets`, `GET /budgets/status`, `GET /budgets/:category`, `PUT /budgets/:category`, and `DELETE /budgets/:category`) backed by `src/budgets.ts` and `src/budget.ts`.
- Strict TypeScript type-checking (`npm run typecheck`) and 13 passing integration tests in `src/api.test.ts` (`npm test`) using `node:test`, `fetch`, an ephemeral server, and temporary files in `os.tmpdir()`.
- Code committed on `part3-updates` and merged into `main` on `https://github.com/ewura-ma/dcit323_lab5`.

Where I stopped
- Completed the core Express 5 API, budget endpoints, type-checking, 13 passing integration tests, and pushed `part3-updates` and `main` to `https://github.com/ewura-ma/dcit323_lab5`; did not complete the optional MongoDB bonus.

Bonus: MongoDB


Reflection
Page 1:


Page 2:


Help and tools used
- Node.js, TypeScript, Express 5, `cors`, and `node:test` in Visual Studio Code with Git and GitHub.
- Gemini AI assistant for debugging TypeScript/Express wiring, writing `node:test` integration tests, setting up the Git remote/branches, and drafting reflection notes.

Plagiarism pledge
I affirm that all work submitted for this course, including assignments, designs and code, is entirely my own. Any external materials, such as images, videos, templates, libraries, or code snippets, will be properly cited. I understand that plagiarism or unauthorised collaboration constitutes academic misconduct and may lead to the failure of the course and further disciplinary action.

Name and date: Ewurama Nyrako Opoku-Kwabiah — December 14, 2026