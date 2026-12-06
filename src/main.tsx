import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import './styles.css';
import Layout from './components/Layout';
import Home from './pages/Home';
import FirstFollowPage from './pages/FirstFollowPage';
import LeftRecursionPage from './pages/LeftRecursionPage';
import LeftFactoringPage from './pages/LeftFactoringPage';
import LL1Page from './pages/LL1Page';
import TokenizerPage from './pages/TokenizerPage';
import CompilerPage from './pages/CompilerPage';
import AsciiPage from './pages/AsciiPage';
import NotFound from './pages/NotFound';

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/first-follow', element: <FirstFollowPage /> },
      { path: '/left-recursion', element: <LeftRecursionPage /> },
      { path: '/left-factoring', element: <LeftFactoringPage /> },
      { path: '/ll1', element: <LL1Page /> },
      { path: '/tokenizer', element: <TokenizerPage /> },
      { path: '/compiler', element: <CompilerPage /> },
      { path: '/ascii', element: <AsciiPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
