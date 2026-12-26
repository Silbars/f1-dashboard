import { Link } from 'react-router';
import { PageHeader } from '../components/States';

export default function NotFoundPage() {
  return (
    <section>
      <PageHeader title="Page not found" />
      <Link to="/" className="text-accent-text underline">
        Back to the home page
      </Link>
    </section>
  );
}
