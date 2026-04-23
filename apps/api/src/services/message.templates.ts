import { env } from '../config/env';
import { formatCurrency, formatDate, formatPhone } from '../utils/format';

export const templates = {
  welcome(name?: string): string {
    const greeting = name ? `Welcome back, *${name}*! 👋` : `Welcome to *${env.APP_NAME}*! 🏦`;
    return `${greeting}\n\nYour intelligent banking assistant is ready.\n\n${templates.mainMenu()}`;
  },

  mainMenu(): string {
    return (
      `🏦 *${env.APP_NAME} — Main Menu*\n\n` +
      `Please select an option:\n\n` +
      `1️⃣  Check Balance\n` +
      `2️⃣  Transfer Money\n` +
      `3️⃣  Transaction History\n` +
      `4️⃣  Mini Statement\n` +
      `5️⃣  Help\n\n` +
      `_Type the number of your choice._`
    );
  },

  registrationStart(): string {
    return (
      `👋 Welcome to *${env.APP_NAME}*!\n\n` +
      `Let's set up your account in just a few steps.\n\n` +
      `*Step 1 of 3*\nWhat is your full name?`
    );
  },

  askForPin(step: number, total = 3): string {
    return `🔐 *Step ${step} of ${total}*\nCreate a 4-digit PIN for your account.\n\n_Your PIN keeps your account secure. Do not share it._`;
  },

  confirmPin(): string {
    return `🔐 *Step 3 of 3*\nPlease re-enter your 4-digit PIN to confirm.`;
  },

  registrationSuccess(name: string, accountNumber: string, balance: string): string {
    return (
      `✅ *Account Created Successfully!*\n\n` +
      `👤 Name: *${name}*\n` +
      `🏦 Account No: *${accountNumber}*\n` +
      `💰 Opening Balance: *${balance}*\n\n` +
      `${templates.mainMenu()}`
    );
  },

  invalidPin(): string {
    return `❌ Invalid PIN. Please enter a *4-digit number* (e.g. 1234).`;
  },

  pinMismatch(): string {
    return `❌ PINs do not match. Please start over.\n\n${templates.askForPin(2)}`;
  },

  wrongPin(attemptsLeft: number): string {
    if (attemptsLeft <= 0) {
      return `🔒 *Account Locked*\n\nToo many incorrect PIN attempts. Please contact support to unlock your account.`;
    }
    return `❌ Incorrect PIN. You have *${attemptsLeft}* attempt${attemptsLeft === 1 ? '' : 's'} remaining.`;
  },

  balance(name: string, accountNumber: string, balance: string): string {
    return (
      `💰 *Account Balance*\n\n` +
      `👤 ${name}\n` +
      `🏦 Acct: ****${accountNumber.slice(-4)}\n` +
      `💵 Balance: *${balance}*\n\n` +
      `_Reply *menu* to return to main menu._`
    );
  },

  askTransferRecipient(): string {
    return (
      `📤 *Transfer Money — Step 1 of 3*\n\n` +
      `Enter the recipient's phone number:\n` +
      `_(e.g. +2348012345678)_\n\n` +
      `_Reply *cancel* to abort._`
    );
  },

  confirmRecipient(recipientName: string, recipientPhone: string): string {
    return (
      `👤 *Recipient Found*\n\n` +
      `Name: *${recipientName}*\n` +
      `Phone: ${formatPhone(recipientPhone)}\n\n` +
      `📤 *Transfer Money — Step 2 of 3*\n` +
      `How much do you want to send? (${env.CURRENCY_SYMBOL})\n` +
      `_Min: ${formatCurrency(env.MIN_TRANSFER_AMOUNT)}_`
    );
  },

  recipientNotFound(phone: string): string {
    return (
      `❌ No ${env.APP_NAME} account found for *${phone}*.\n\n` +
      `Please check the number and try again, or type *cancel* to abort.`
    );
  },

  cannotSendToSelf(): string {
    return `❌ You cannot transfer money to yourself. Please enter a different recipient.`;
  },

  invalidAmount(): string {
    return (
      `❌ Invalid amount. Please enter a valid number greater than ${formatCurrency(env.MIN_TRANSFER_AMOUNT)}.\n` +
      `_(e.g. 5000)_`
    );
  },

  transferSummary(
    recipientName: string,
    amount: string,
    fee: string,
    total: string,
  ): string {
    return (
      `📋 *Transfer Summary*\n\n` +
      `To: *${recipientName}*\n` +
      `Amount: *${amount}*\n` +
      `Fee: *${fee}*\n` +
      `Total Debit: *${total}*\n\n` +
      `🔐 *Step 3 of 3*\nEnter your PIN to confirm this transfer.`
    );
  },

  transferSuccess(
    recipientName: string,
    amount: string,
    reference: string,
    newBalance: string,
  ): string {
    return (
      `✅ *Transfer Successful!*\n\n` +
      `Sent: *${amount}* to *${recipientName}*\n` +
      `Reference: _${reference}_\n` +
      `New Balance: *${newBalance}*\n\n` +
      `_Reply *menu* to return to main menu._`
    );
  },

  transferReceived(senderName: string, amount: string, newBalance: string): string {
    return (
      `💵 *Credit Alert*\n\n` +
      `You received *${amount}* from *${senderName}*\n` +
      `New Balance: *${newBalance}*\n\n` +
      `_Reply *menu* to check your account._`
    );
  },

  insufficientBalance(available: string): string {
    return (
      `❌ *Insufficient Balance*\n\n` +
      `Available: *${available}*\n\n` +
      `Please enter a lower amount or type *cancel* to abort.`
    );
  },

  dailyLimitExceeded(limit: string): string {
    return (
      `❌ *Daily Limit Exceeded*\n\n` +
      `Your daily transfer limit is *${limit}*.\n` +
      `The limit resets at midnight.\n\n` +
      `_Type *menu* to return._`
    );
  },

  transactionHistory(
    transactions: Array<{
      type: string;
      amount: string;
      description: string | null;
      createdAt: Date;
      status: string;
    }>,
  ): string {
    if (transactions.length === 0) {
      return `📭 No transactions found.\n\n_Reply *menu* to return._`;
    }

    const lines = transactions
      .map((tx) => {
        const icon = tx.type === 'TRANSFER' ? '📤' : tx.type === 'DEPOSIT' ? '📥' : '💸';
        const statusIcon = tx.status === 'COMPLETED' ? '✅' : tx.status === 'FAILED' ? '❌' : '⏳';
        return `${icon} ${tx.amount} — ${tx.description ?? tx.type}\n   ${formatDate(tx.createdAt)} ${statusIcon}`;
      })
      .join('\n\n');

    return `📊 *Last ${transactions.length} Transactions*\n\n${lines}\n\n_Reply *menu* to return._`;
  },

  help(): string {
    return (
      `ℹ️  *${env.APP_NAME} Help*\n\n` +
      `*Commands:*\n` +
      `• *menu* — Return to main menu\n` +
      `• *balance* — Quick balance check\n` +
      `• *cancel* — Cancel current action\n` +
      `• *stop* — End session\n\n` +
      `*Support:*\n` +
      `📧 support@neobank.com\n` +
      `📞 0800-NEOBANK (toll-free)\n\n` +
      `_Reply *menu* to return._`
    );
  },

  invalidOption(): string {
    return `❓ Unrecognised option. Please choose from the menu:\n\n${templates.mainMenu()}`;
  },

  sessionExpired(): string {
    return `⏰ Your session has expired. Please send *hi* to start again.`;
  },

  accountFrozen(): string {
    return `🔒 Your account is currently frozen. Please contact support.`;
  },

  operationCancelled(): string {
    return `✅ Operation cancelled.\n\n${templates.mainMenu()}`;
  },
};
