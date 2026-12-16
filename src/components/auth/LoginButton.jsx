import Button from '../ui/Button.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { useToast } from '../../context/ToastProvider.jsx'
import { errorMessage } from '../../lib/errors.js'

export default function LoginButton() {
  const { signIn } = useAuth()
  const toast = useToast()
  return (
    <Button onClick={() => signIn().catch((e) => toast(errorMessage(e), 'danger'))}>
      Continue with Google
    </Button>
  )
}
