import { createExpressApp } from "./express-app.ts";

const port = Number(process.env.PORT ?? 3000);
const app = createExpressApp();

app.listen(port, () => {
  console.log(`Express server listening on http://localhost:${port}`);
});
