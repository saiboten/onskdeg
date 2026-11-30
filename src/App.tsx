import { useEffect, useLayoutEffect, useState, Suspense } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";

import { YourWishList } from "./components/yours/YourWishList";
import { YourWishDetails } from "./components/yours/YourWishDetails";
import { UploadWishesPage } from "./components/yours/UploadWishesPage";
import { ReceivedGifts } from "./components/yours/ReceivedGifts";

import { SelectWishList } from "./components/selectwishlist/SelectWishList";
import { OthersWishList } from "./components/others/OthersWishList";
import { OtherWishDetail } from "./components/others/OtherWishDetail";
import { HeaderComponent } from "./components/header/Header";
import { Login } from "./components/login/Login";
import Loading from "./components/common/Loading";
import { GlobalLoading } from "./components/common/GlobalLoading";
import { AddChild } from "./components/childs/AddChild";
import { AddKohort } from "./components/group/AddKohort";
import firebase from "./components/firebase/firebase";
import { Settings } from "./components/settings/Settings";
import { LegacyWishes } from "./components/LegacyWishes";
import { GroupAdmin } from "./components/settings/GroupAdmin";
import { PrivacyPolicy } from "./components/PrivacyPolicy";
import { TermsOfService } from "./components/TermsOfService";
import { DeleteMe } from "./components/DeleteMe";
import { ChildAdmin } from "./components/settings/ChildAdmin";
import ScrollToTop from "./components/ScrollToTop";
import { MyPurchases } from "./components/MyPurchases";
import { BuyLists } from "./components/buylist/BuyLists";
import { BuyListDetail } from "./components/buylist/BuyListDetail";
import { FixWishes } from "./components/FixWishes";
import { Profile } from "./components/Profile";
import { useQuery } from "@tanstack/react-query";
import { settingsQuery } from "./hooks/useSettings";
import { LoginWrapper } from "./components/login/LoginWrapper";
import { UnstyledLink } from "./components/common/Link";

const App = () => {
  const [uid, setUid] = useState<string | undefined>();
  const [firebaseUser, setFirebaseUser] = useState<firebase.User | undefined>();
  const [uidResolved, setUidResolved] = useState(false);
  const {
    data: settings,
    isPending: isLoading,
    isError,
  } = useQuery(settingsQuery(uid || ""));

  // undefined while auth or settings are loading: keep the theme that
  // index.html restored from localStorage instead of flashing the default.
  const theme = !uidResolved
    ? undefined
    : !uid
      ? "dark"
      : isLoading
        ? undefined
        : settings?.festivitasThemesEnabled
          ? "christmas"
          : settings?.darkMode
            ? "dark"
            : "light";

  useLayoutEffect(() => {
    if (!theme) return;
    document.documentElement.dataset.theme = theme;
    // Only remember a signed-in user's choice; the login page is always dark.
    if (!uid) return;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Storage can be unavailable (private mode); the flash is then harmless.
    }
  }, [theme, uid]);

  useEffect(() => {
    firebase.auth().onAuthStateChanged(function (user) {
      if (user != null) {
        setUid(user.uid);
        setFirebaseUser(user);
      } else {
        setUid("");
        setFirebaseUser(undefined);
      }
      setUidResolved(true);
    });
  }, []);

  if (!uidResolved || isLoading) {
    return <Loading />;
  }

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-24 text-[1.6rem] text-text">
        Noe har gått galt. Prøv å laste siden på nytt.
      </div>
    );
  }

  if (!uid) {
    return (
      <HashRouter>
        <Routes>
          <Route
            path="/privacypolicy"
            element={
              <LoginWrapper>
                <PrivacyPolicy />
              </LoginWrapper>
            }
          ></Route>
          <Route
            path="/tos"
            element={
              <LoginWrapper>
                <TermsOfService />
              </LoginWrapper>
            }
          ></Route>
          <Route path="/" element={<Login />}></Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    );
  }

  return (
    <HashRouter>
      <ScrollToTop />
      <Suspense fallback={<GlobalLoading />}>
        <HeaderComponent uid={uid} />
        <main className="mx-auto max-w-1030 rounded-[24px] bg-primary-dark py-32 shadow-[0_8px_30px_rgba(0,0,0,0.25)] max-[1062px]:mx-16 max-[450px]:mx-8 max-[450px]:rounded-[18px] max-[450px]:py-24">
          <Routes>
            <Route
              path="/wish/:uid/:wishid"
              element={<YourWishDetails />}
            ></Route>
            <Route
              path="/upload-wishes"
              element={<UploadWishesPage uid={uid} />}
            ></Route>
            <Route
              path="/others"
              element={<SelectWishList uid={uid} />}
            ></Route>
            <Route
              path="/mypurchases"
              element={<MyPurchases uid={uid} />}
            ></Route>
            <Route path="/buylists" element={<BuyLists uid={uid} />}></Route>
            <Route
              path="/buylists/:id"
              element={<BuyListDetail myUid={uid} />}
            ></Route>
            <Route
              path="/other/:uid/:wishid"
              element={<OtherWishDetail myUid={uid} />}
            ></Route>
            <Route
              path="/other/:uid"
              element={<OthersWishList myUid={uid} />}
            ></Route>
            <Route path="/addchild" element={<AddChild uid={uid} />}></Route>
            <Route path="/profile" element={<Profile uid={uid} />}></Route>
            <Route
              path="/received"
              element={<ReceivedGifts uid={uid} />}
            ></Route>
            <Route
              path="/settings/kohort/:kohortId"
              element={<GroupAdmin myUid={uid} />}
            ></Route>
            <Route
              path="/settings/child/:childId"
              element={<ChildAdmin myUid={uid} />}
            ></Route>
            <Route
              path="/settings"
              element={<Settings firebaseUser={firebaseUser} uid={uid} />}
            ></Route>
            <Route path="/addgroup" element={<AddKohort uid={uid} />}></Route>
            <Route path="/privacypolicy" element={<PrivacyPolicy />}></Route>
            <Route path="/tos" element={<TermsOfService />}></Route>
            <Route path="/deleteme" element={<DeleteMe />}></Route>
            <Route path="/legacy" element={<LegacyWishes uid={uid} />}></Route>
            <Route path="/fixwishes" element={<FixWishes />}></Route>
            <Route
              path="/"
              element={<YourWishList firebaseUser={firebaseUser} uid={uid} />}
            ></Route>
          </Routes>
        </main>
        <footer className="flex justify-center gap-24 px-16 pt-20 pb-32 text-[1.3rem]">
          <UnstyledLink
            className="opacity-60 hover:opacity-100"
            to="/privacypolicy"
          >
            Personvern
          </UnstyledLink>
          <UnstyledLink className="opacity-60 hover:opacity-100" to="/tos">
            Vilkår
          </UnstyledLink>
        </footer>
      </Suspense>
    </HashRouter>
  );
};

export default App;
