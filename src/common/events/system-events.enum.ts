export enum SystemEvents {
  // Inventory
  PRODUCT_LOW_STOCK = 'product.low_stock',
  DEFECTIVE_PRODUCT_REPORTED = 'product.defective_reported',
  
  // Transactions
  TRANSACTION_CREATED = 'transaction.created',
  TRANSACTION_RETURNED = 'transaction.returned',
  
  // Subscriptions
  SUBSCRIPTION_REQUEST_CREATED = 'subscription.request_created',
  SUBSCRIPTION_STATUS_CHANGED = 'subscription.status_changed',
  
  // Security/Audit
  AUDIT_SENSITIVE_ACTION = 'audit.sensitive_action',
}
