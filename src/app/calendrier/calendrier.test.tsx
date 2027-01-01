/**
 * TDD Tests for Calendrier Page
 * Tests the calendar functionality, appointment management, and database sync
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { createClient } from '@/lib/supabase/client'
import { CalendrierPage } from './page'
import userEvent from '@testing-library/user-event'

describe('Calendrier Page - TDD Workflow', () => {
  // Setup Supabase mock client
  const mockSupabaseClient = {
    from: vi.fn(),
  }

  beforeEach(() => {
    // Reset all mocks before each test
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('Database Adequation - Appointments', () => {
    it('should load appointments from database and display them', async () => {
      // Mock Supabase responses
      const mockAppointments = [
        {
          id: '1',
          company_id: '1',
          client_id: '1',
          vehicle_id: null,
          type: 'nettoyage',
          title: 'Nettoyage extérieur',
          description: 'Lavage extérieur du véhicule',
          start_at: '2024-01-15T09:00:00Z',
          end_at: '2024-01-15T11:00:00Z',
          status: 'planifie',
          color: null,
          assigned_to: null,
          location_text: null,
          status_badge: null,
          created_at: '2024-01-10T08:00:00Z',
        },
      ]

      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: mockAppointments,
        error: null,
      })
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      })
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      })
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      })
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      })

      render(<CalendrierPage />)

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('1 rendez-vous')).toBeInTheDocument()
      })
    })

    it('should filter appointments by company', async () => {
      const mockAppointments = [
        {
          id: '1',
          company_id: '1',
          client_id: '1',
          vehicle_id: null,
          type: 'nettoyage',
          title: 'Nettoyage extérieur',
          start_at: '2024-01-15T09:00:00Z',
          end_at: '2024-01-15T11:00:00Z',
          status: 'planifie',
        },
      ]

      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // companies
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // users
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: mockAppointments,
        error: null,
      }) // clients
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // vehicles
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // appointments

      render(<CalendrierPage />)

      // Select company filter
      const companySelect = screen.getById('company-filter')
      fireEvent.change(companySelect, { target: { value: '1' } })
      await waitFor(() => {
        expect(screen.getByText('1 rendez-vous')).toBeInTheDocument()
      })
    })
  })

  describe('Formulaire - Création de rendez-vous', () => {
    it('should create a new appointment with valid data', async () => {
      const mockAppointments = []

      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // companies
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // users
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // clients
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // vehicles
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [/* created appointment */],
        error: null,
      }) // appointments after create

      render(<CalendrierPage />)

      // Open form
      const addButton = screen.getByText('Rendez-vous')
      await userEvent.click(addButton)
      await waitFor(() => expect(screen.getByRole('form')).toBeVisible())

      // Fill form
      const clientSelect = screen.getByLabelText('Client')
      fireEvent.change(clientSelect, { target: { value: '' } }) // empty = all clients

      const titleInput = screen.getByLabelType('text').withPlaceholder('Nettoyage complet')
      await userEvent.type(titleInput, 'Nettoyage complet')

      const startInput = screen.getByLabelType('datetime-local').withAttribute('placeholder', '2024-01-15T09:00')
      await userEvent.type(startInput, '2024-01-15T09:00')

      const endInput = screen.getByLabel('Fin')
      await userEvent.type(endInput, '2024-01-15T11:00')

      // Submit form
      const submitButton = screen.getByType('button').getByRole('submit')
      await userEvent.click(submitButton)

      // Verify success
      await waitFor(() => {
        expect(screen.getByText('Rendez-vous ajouté au planning')).toBeInTheDocument()
      })
    })

    it('should show validation errors for missing required fields', async () => {
      render(<CalendrierPage />)

      const addButton = screen.getByText('Rendez-vous')
      await userEvent.click(addButton)
      await waitFor(() => expect(screen.getRole('form')).toBeVisible())

      // Try to submit without filling required fields
      const submitButton = screen.getByType('button').getByRole('submit')
      await userEvent.click(submitButton)

      // Verify error messages
      await waitFor(() => {
        expect(screen.getByText('Client requis')).toBeInTheDocument()
        expect(screen.getByText('Titre requis')).toBeInTheDocument()
      })
    })
  })

  describe('Interface - Affichage du calendrier', () => {
    it('should display the calendar grid structure', async () => {
      render(<CalendrierPage />)

      // Wait for data load
      await waitFor(() => {
        // Calendar grid exists
        expect(screen.getByRole('grid')).toBeInTheDocument()
      })
    })

    it('should display navigation controls', async () => {
      render(<CalendrierPage />)

      // Previous month button
      const prevButton = screen.getByText('Précédent')
      expect(prevButton).toBeInTheDocument()

      // Next month button
      const nextButton = screen.getByText('Suivant')
      expect(nextButton).toBeInTheDocument()

      // Today button
      const todayButton = screen.getByText('Aujourd\'hui')
      expect(todayButton).toBeInTheDocument()
    })

    it('should display the weekdays header', async () => {
      render(<CalendrierPage />)

      const weekdays = screen.getAllByRole('grid', { name: /lun\./i })
      expect(weekdays.length).toBe(7)
    })

    it('should display appointments on the correct dates', async () => {
      const mockAppointments = [
        {
          id: '1',
          start_at: '2024-01-15T09:00:00Z',
          title: 'Rendez-vous test',
        },
      ]

      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // companies
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // users
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // clients
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // vehicles
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: mockAppointments,
        error: null,
      }) // appointments

      render(<CalendrierPage />)

      await waitFor(() => {
        // Should find the appointment on day 15
        const dayElements = screen.getAllByRole('grid', {
          name: /15/,
        })
        expect(dayElements.length).toBeGreaterThan(0)
      })
    })
  })

  describe('Statut - Mise à jour du statut', () => {
    it('should mark appointment as terminé', async () => {
      const mockAppointments = [
        {
          id: '1',
          title: 'Nettoyage',
          status: 'planifie',
        },
      ]

      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // companies
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // users
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // clients
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: [],
        error: null,
      }) // vehicles
      ;(mockSupabaseClient.from as any).mockResolvedValueOnce({
        data: mockAppointments,
        error: null,
      }) // appointments

      render(<CalendrierPage />)

      await waitFor(() => {
        expect(screen.getByText('Nettoyage')).toBeInTheDocument()
      })

      // Find the terminer button
      const terminerButtons = screen.getAllByRole('button', {
        name: /Marquer terminé/i,
      })
      expect(terminerButtons.length).toBeGreaterThan(0)

      // Click to mark as terminated
      await userEvent.click(terminerButtons[0])

      // Verify status changed
      await waitFor(() => {
        const statusBadges = screen.getAllByRole('span', {
          className: /bg-zinc-200 text-zinc-700/i,
        })
        expect(statusBadges.length).toBeGreaterThan(0)
      })
    })
  })
})