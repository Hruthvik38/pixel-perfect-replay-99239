import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useFinance } from "@/store/finance";

/** First sign-in on a browser that already holds finances: offer to move them into the account. */
export function ImportOffer() {
  const { offerImport, browserCopy, importBrowserCopy, dismissImportOffer } = useFinance();
  const navigate = useNavigate();
  return (
    <AlertDialog open={offerImport && browserCopy !== null}>
      <AlertDialogContent className="rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Bring in the finances saved in this browser?</AlertDialogTitle>
          <AlertDialogDescription>
            {browserCopy
              ? `This browser holds ${browserCopy.expenses.length} expenses, ${browserCopy.incomes.length} income sources, ${browserCopy.goals.length} goals and ${browserCopy.holdings.length} investments from before you had an account. Importing moves them into your account, so they are private to you and available wherever you sign in.`
              : ""}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={() => {
              dismissImportOffer();
              toast("Kept in this browser. You can import it later from Settings.");
            }}
          >
            Start fresh
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              importBrowserCopy();
              toast.success("Your finances are now saved in your account");
              // The welcome steps were only showing because the account was empty.
              void navigate({ to: "/dashboard" });
            }}
          >
            Import my finances
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
