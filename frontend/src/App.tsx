import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import BookingsPage from './pages/BookingsPage'
import NotFoundPage from './pages/NotFoundPage'
import SchedulePage from './pages/SchedulePage'
import ShipmentsPage from './pages/ShipmentsPage'
import NeedsActionPage from './pages/NeedsActionPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<NeedsActionPage />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="shipped" element={<ShipmentsPage />} />
          <Route path="bookings" element={<BookingsPage />} />
          <Route path="bookings/:orderkey" element={<BookingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
