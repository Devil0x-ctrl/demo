import { UpdatePasswordForm } from "../_components/password-forms";

export default function UpdatePasswordPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-center text-3xl font-medium">Choose a new password</h1>
      <UpdatePasswordForm />
    </main>
  );
}
