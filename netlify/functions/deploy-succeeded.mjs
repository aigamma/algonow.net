import { readFile } from 'node:fs/promises';
import { getDeployStore } from '@netlify/blobs';
import { auditAtlas } from '../retrieval/reuse.mjs';

// Netlify verifies the deployment event. A browser cannot request a scan.
// The deployment store prevents an older catalog's report from carrying over.
export default async function onDeploy(request, context) {
  const { payload } = await request.json();
  if (context.deploy?.context !== 'production' || !payload?.id || payload.id !== context.deploy.id) return;
  try {
    const rows = JSON.parse(await readFile('build/atlas-manifest.json', 'utf8'));
    const summary = await auditAtlas(rows, {
      url: Netlify.env.get('QDRANT_URL'), key: Netlify.env.get('QDRANT_API_KEY'),
    });
    await getDeployStore('atlas-health').setJSON('coverage', summary);
    console.log('Verified atlas coverage', summary);
  } catch (error) {
    const reason = /^(?:invalid_atlas_settings|inconsistent_generation|invalid_active_alias|active_alias_changed|upstream_status_\d{3})$/.test(error?.message)
      ? error.message : 'comparison_unavailable';
    console.error('Atlas check failed', reason);
    throw new Error('atlas_comparison_failed');
  }
}
