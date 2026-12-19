import { notFound } from 'next/navigation';

export default async function DevelopmentStatesPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  const { StatePlayground } = await import('@/app/dev/states/state-playground');
  return <StatePlayground />;
}
