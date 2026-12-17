import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import { AuthProvider } from "./auth/Auth";
import { I18nProvider, useI18n } from "./i18n/I18n";
import { Layout, RequireAuth } from "./components/Layout";
import { Empty, LinkButton, PageSpinner } from "./components/ui";

const Home = lazy(() => import("./pages/Home"));
const Browse = lazy(() => import("./pages/Browse"));
const BookDetail = lazy(() => import("./pages/BookDetail"));
const ShareBook = lazy(() => import("./pages/ShareBook"));
const Loans = lazy(() => import("./pages/Loans"));
const LoanDetail = lazy(() => import("./pages/LoanDetail"));
const SignIn = lazy(() => import("./pages/SignIn"));
const Shelf = lazy(() => import("./pages/Account").then((m) => ({ default: m.Shelf })));
const Favourites = lazy(() => import("./pages/Account").then((m) => ({ default: m.Favourites })));
const Profile = lazy(() => import("./pages/Account").then((m) => ({ default: m.Profile })));
const UserPage = lazy(() => import("./pages/Account").then((m) => ({ default: m.UserPage })));

function NotFound() {
  const { t } = useI18n();
  return (
    <div className="container pt-16">
      <Empty title={t("common.notFound")} action={<LinkButton to="/">{t("common.home")}</LinkButton>} />
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/books", element: <Browse /> },
      { path: "/books/:id", element: <BookDetail /> },
      { path: "/users/:id", element: <UserPage /> },
      { path: "/signin", element: <SignIn /> },
      {
        element: <RequireAuth />,
        children: [
          { path: "/share", element: <ShareBook /> },
          { path: "/books/:id/edit", element: <ShareBook /> },
          { path: "/shelf", element: <Shelf /> },
          { path: "/loans", element: <Loans /> },
          { path: "/loans/:id", element: <LoanDetail /> },
          { path: "/favourites", element: <Favourites /> },
          { path: "/profile", element: <Profile /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <Suspense fallback={<PageSpinner />}>
            <RouterProvider router={router} />
          </Suspense>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  </StrictMode>
);
