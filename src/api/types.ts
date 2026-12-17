// Shapes of the data the KitobOL API sends back (see server/src/serialize.ts).

export type Names = { uz: string; ru: string; en: string };

export type PublicUser = {
  id: string;
  name: string;
  bio: string;
  avatarUrl: string | null;
  city: { id: number; name: Names } | null;
  joinedAt: string;
};

export type Me = PublicUser & { email: string | null; phone: string | null };

export type BookMode = "LEND" | "GIVEAWAY";
export type BookStatus = "AVAILABLE" | "RESERVED" | "ON_LOAN" | "GIVEN" | "HIDDEN";
export type BookLanguage = "uz" | "ru" | "en" | "other";
export type BookCondition = "NEW" | "GOOD" | "WORN";

export type Book = {
  id: string;
  title: string;
  author: string;
  language: BookLanguage;
  condition: BookCondition;
  description: string;
  images: string[];
  mode: BookMode;
  marketPrice: number;
  depositAmount: number;
  loanDays: number;
  status: BookStatus;
  createdAt: string;
  category?: { id: number; slug: string; name: Names };
  city?: { id: number; name: Names };
  district: { id: number; name: Names } | null;
  owner?: PublicUser;
  isFavourite: boolean;
};

export type BookDetail = Book & {
  myLoan: { id: string; status: LoanStatus } | null;
  timesShared: number;
  ownerRating: { average: number | null; count: number };
};

export type Page<T> = { total: number; items: T[] };

export type LoanStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "DEPOSIT_HELD"
  | "ON_LOAN"
  | "RETURN_PENDING"
  | "COMPLETED"
  | "DECLINED"
  | "CANCELLED"
  | "DISPUTED"
  | "FORFEITED";

export type DepositStatus = "NONE" | "AWAITING" | "HELD" | "REFUNDED" | "PAID_TO_OWNER" | "SPLIT";

export type LoanAction =
  | "accept"
  | "decline"
  | "cancel"
  | "pay_deposit"
  | "confirm_handover"
  | "mark_returned"
  | "confirm_return"
  | "report_problem"
  | "accept_claim"
  | "withdraw_claim"
  | "claim_deposit";

export type Loan = {
  id: string;
  status: LoanStatus;
  mode: BookMode;
  depositAmount: number;
  depositStatus: DepositStatus;
  depositToOwner: number;
  message: string;
  ownerHandedOver: boolean;
  borrowerReceived: boolean;
  loanDays: number;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
  book: Book;
  owner: PublicUser;
  borrower: PublicUser;
  myRole: "owner" | "borrower";
  actions: LoanAction[];
};

export type LoanDetail = Loan & {
  events: { id: string; type: string; note: string; createdAt: string; actor: { id: string; name: string } }[];
  myReview: { rating: number; comment: string } | null;
  canReview: boolean;
};

export type UserProfile = PublicUser & {
  rating: { average: number | null; count: number };
  booksShared: number;
  booksBorrowed: number;
  reviews: { id: string; rating: number; comment: string; createdAt: string; author: { id: string; name: string } }[];
};

export type Category = { id: number; slug: string; name: Names };
export type Place = { id: number; name: Names };
export type Stats = { books: number; readers: number; completedLoans: number; givenAway: number };
