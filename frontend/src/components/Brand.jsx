import { Link } from 'react-router-dom';
export function Brand({ to = '/' }) { return <Link className="brand" to={to}><span className="brand-mark" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none"><path d="M4 7h7l3 5h6M4 12h4l3 5h9M16 7h4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg></span>TaskFlow</Link>; }
