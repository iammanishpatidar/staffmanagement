import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { Button } from '@/components/ui/button';

export default async function Home() {
  const res = await fetch(process.env.NEXT_PUBLIC_API_URL + '/', {
    cache: 'no-store',
  });
  const data = await res.json();

  return (
    <main style={{ padding: 24 }}>
      <h1>Next + Nest Monorepo</h1>
      <pre>{JSON.stringify(data, null, 2)}</pre>
      <Button variant='default'>Click me</Button>
      <AnimatedThemeToggler />
    </main>
  );
}
