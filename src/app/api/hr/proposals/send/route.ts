import { sendDocumentEmail } from "@/lib/hr/document-email";

export const POST = (request: Request) => sendDocumentEmail(request, "proposal", "proposalId");
