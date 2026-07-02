# Test Index

This workspace keeps tests close to the runtime they verify:

- Python agent unit tests: `agent/tests`
- Desktop/Electron tests: `apps/desktop/electron/*.test.ts`
- Agent safety evals: `evals/agent`

Useful commands:

```bash
npm run i18n:check
npm run typecheck
npm run test
npm run agent:evals
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python -m pytest agent/tests
```
