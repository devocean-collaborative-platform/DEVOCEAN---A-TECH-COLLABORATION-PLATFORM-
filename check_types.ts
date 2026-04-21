import { execSync } from 'child_process'

try {
  const output = execSync('npx tsc src/app/\\(main\\)/active-team/\\[workspaceId\\]/page.tsx src/app/\\(main\\)/active-team/\\[workspaceId\\]/WorkspaceClient.tsx --noEmit --esModuleInterop --skipLibCheck --target esnext --moduleResolution node --jsx preserve --allowJs --strict', { encoding: 'utf8' })
  console.log('No issues found')
} catch (error: any) {
  console.log(error.stdout)
}
