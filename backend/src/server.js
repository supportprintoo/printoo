import { app } from './app.js';
import { env } from './config/env.js';
import { getProductionEnvIssues } from './config/env.js';

const productionIssues = getProductionEnvIssues();
if (productionIssues.length) {
  console.error('PrintEase production configuration is incomplete:', productionIssues);
  process.exitCode = 1;
  throw new Error('Production configuration validation failed.');
}

app.listen(env.PORT, () => {
  console.log(`PrintEase API listening on port ${env.PORT}`);
  console.log('Printoo automatic document deletion is disabled.');
});
