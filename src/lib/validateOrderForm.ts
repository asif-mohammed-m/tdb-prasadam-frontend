import { isValidIsoDate, localToday } from './date.ts'

export type OrderFormValues = {
  customerName: string
  phone: string
  counterId: string
  pickupDate: string
}

export type OrderFormErrors = Partial<Record<keyof OrderFormValues, string>>

export function validateOrderForm(values: OrderFormValues, today: string = localToday()): OrderFormErrors {
  const errors: OrderFormErrors = {}

  const name = values.customerName.trim()
  if (!name) errors.customerName = 'Enter your name'
  else if (name.length < 2) errors.customerName = 'Name must be at least 2 characters'

  if (!values.phone) errors.phone = 'Enter your phone number'
  else if (!/^[6-9]\d{9}$/.test(values.phone)) {
    errors.phone = 'Enter a valid 10-digit mobile number'
  }

  if (!values.counterId) errors.counterId = 'Choose a collection counter'

  if (!values.pickupDate) errors.pickupDate = 'Choose a collection date'
  else if (!isValidIsoDate(values.pickupDate)) errors.pickupDate = 'Enter a valid date'
  else if (values.pickupDate < today) errors.pickupDate = 'Collection date cannot be in the past'

  return errors
}
