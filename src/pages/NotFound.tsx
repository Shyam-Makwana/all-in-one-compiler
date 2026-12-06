import { Link, useLocation } from 'react-router';
import { PageHead } from '../components/ui';

export default function NotFound() {
  const { pathname } = useLocation();
  return (
    <>
      <PageHead title="No rule for this page">
        The parser found a token it did not expect. This address does not match any tool.
      </PageHead>
      <p className="field">
        <code className="bad-path">{pathname}</code>
      </p>
      <p className="field">
        <Link to="/">Go to the list of tools</Link>
      </p>
    </>
  );
}
