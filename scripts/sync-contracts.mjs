import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const contractsDir = path.join(rootDir, 'contracts');
const sourceDir = path.join(contractsDir, 'openapi');
const targetDir = path.join(rootDir, 'src', 'contracts', 'openapi');
const outputFile = path.join(rootDir, 'src', 'contracts', 'api.generated.ts');

function resolveBackendContractsDir(argv, env) {
  const fromBackendIndex = argv.findIndex(
    (arg) => arg === '--from-backend' || arg.startsWith('--from-backend=')
  );

  if (fromBackendIndex !== -1) {
    const arg = argv[fromBackendIndex];
    if (arg.startsWith('--from-backend=')) {
      const explicitDir = arg.slice('--from-backend='.length).trim();
      if (!explicitDir) {
        throw new Error('Option --from-backend=<path> requires a non-empty path.');
      }
      return path.resolve(rootDir, explicitDir);
    }

    const nextArg = argv[fromBackendIndex + 1];
    if (nextArg && !nextArg.startsWith('-')) {
      return path.resolve(rootDir, nextArg);
    }

    const envDir = env.BACKEND_CONTRACTS_DIR?.trim();
    return envDir
      ? path.resolve(rootDir, envDir)
      : path.resolve(rootDir, '../online-auction-backend/contracts');
  }

  const envDir = env.BACKEND_CONTRACTS_DIR?.trim();
  return envDir ? path.resolve(rootDir, envDir) : null;
}

function pullContractsFromBackend(backendContractsDir) {
  const backendOpenapiDir = path.resolve(backendContractsDir, 'openapi');
  if (!fs.existsSync(backendOpenapiDir)) {
    throw new Error(`Backend OpenAPI contracts directory not found: ${backendOpenapiDir}`);
  }

  fs.mkdirSync(sourceDir, { recursive: true });

  const backendOpenapiFiles = fs
    .readdirSync(backendOpenapiDir)
    .filter((file) => file.endsWith('.json'))
    .sort();

  for (const file of backendOpenapiFiles) {
    const srcPath = path.resolve(backendOpenapiDir, file);
    const destPath = path.resolve(sourceDir, file);
    fs.copyFileSync(srcPath, destPath);
    console.log(`  ✓ Pulled ${file} -> contracts/openapi/${file}`);
  }

  const backendSocketPath = path.resolve(backendContractsDir, 'socket.json');
  if (fs.existsSync(backendSocketPath)) {
    fs.mkdirSync(contractsDir, { recursive: true });
    fs.copyFileSync(backendSocketPath, path.join(contractsDir, 'socket.json'));
    console.log('  ✓ Pulled socket.json -> contracts/socket.json');
  }
}

async function syncContracts() {
  console.log('🔄 Syncing contracts...');

  const backendContractsDir = resolveBackendContractsDir(
    process.argv.slice(2),
    process.env
  );
  if (backendContractsDir) {
    console.log(`📥 Pulling contracts from backend: ${backendContractsDir}`);
    pullContractsFromBackend(backendContractsDir);
  }

  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Contracts directory not found: ${sourceDir}`);
  }

  fs.mkdirSync(targetDir, { recursive: true });

  const files = fs
    .readdirSync(sourceDir)
    .filter((file) => file.endsWith('.json'))
    .sort();

  const merged = {
    openapi: '3.1.0',
    info: {
      title: 'Online Auction API',
      version: '1.0.0',
    },
    paths: {},
    components: {
      schemas: {},
      securitySchemes: {},
    },
  };

  for (const file of files) {
    const srcPath = path.join(sourceDir, file);
    const destPath = path.join(targetDir, file);
    fs.copyFileSync(srcPath, destPath);

    const doc = JSON.parse(fs.readFileSync(srcPath, 'utf8'));

    if (doc.paths) {
      for (const [pathKey, pathItem] of Object.entries(doc.paths)) {
        if (!merged.paths[pathKey]) {
          merged.paths[pathKey] = pathItem;
        } else {
          merged.paths[pathKey] = {
            ...merged.paths[pathKey],
            ...pathItem,
          };
        }
      }
    }
    if (doc.components?.schemas) {
      Object.assign(merged.components.schemas, doc.components.schemas);
    }
    if (doc.components?.securitySchemes) {
      Object.assign(merged.components.securitySchemes, doc.components.securitySchemes);
    }
  }

  // Also copy socket.json if present
  const socketSrc = path.join(contractsDir, 'socket.json');
  if (fs.existsSync(socketSrc)) {
    fs.copyFileSync(socketSrc, path.join(rootDir, 'src', 'contracts', 'socket.json'));
  }

  console.log(`📑 Loaded and copied ${files.length} OpenAPI contract files.`);

  const ast = await openapiTS(merged);
  let tsContent = astToString(ast);

  // Add convenience helper exports
  tsContent += `\n
export type ApiPaths = paths;
export type ApiComponents = components;
export type ApiSchemas = components extends { schemas: Record<string, unknown> } ? components['schemas'] : Record<string, unknown>;
`;

  fs.writeFileSync(outputFile, tsContent, 'utf8');
  console.log(`✅ Generated types successfully written to ${path.relative(rootDir, outputFile)}`);
}

syncContracts().catch((err) => {
  console.error('❌ Failed to sync contracts:', err);
  process.exit(1);
});
