import AuthLogin from "./AuthLogin";
import AuthSignUp from "./AuthSignUp";
import { LikeGramLogo } from "../common/ComplexNavbar";
import { useContext } from "react";
import { AuthContext } from "../Login";

export default function AuthenticationHolder() {
  const [authPage] = useContext(AuthContext);

  const isSignUpFlow = authPage === "signup" || authPage === "verify-email";

  return (
    <div className="w-full">
      <div className="flex justify-center mb-4 sm:mb-6">
        <LikeGramLogo size="lg" onLight={true} />
      </div>

      {isSignUpFlow ? <AuthSignUp /> : <AuthLogin />}
    </div>
  );
}
