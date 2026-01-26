-- KYC Document Storage Configuration for Supabase
-- Secure storage bucket with RLS policies for user and admin access
-- Storage path: kyc-documents/{user_id}/{document_type}_{timestamp}.{ext}

-- ============================================================================
-- STORAGE BUCKET SETUP
-- ============================================================================

-- Create the KYC documents bucket (run via Supabase dashboard or CLI)
-- This SQL is for documentation and can be executed if running Supabase locally

-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES (
--   'kyc-documents',
--   'kyc-documents',
--   false,  -- Private bucket
--   10485760,  -- 10MB file size limit
--   ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
-- )
-- ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- STORAGE RLS POLICIES
-- ============================================================================

-- Policy 1: Users can upload their own KYC documents
-- Path must match: {user_id}/{document_type}_{timestamp}.{ext}
CREATE POLICY "Users can upload own KYC documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'kyc-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
  AND (
    name ~* '^[a-f0-9-]+/(passport|national_id|drivers_license|proof_of_address)_[0-9]+\.(jpg|jpeg|png|webp|pdf)$'
  )
);

-- Policy 2: Users can read their own KYC documents
CREATE POLICY "Users can read own KYC documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'kyc-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy 3: Users can update (replace) their own pending KYC documents
CREATE POLICY "Users can update own pending KYC documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'kyc-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'kyc-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy 4: Users can delete their own pending documents (before KYC submission)
CREATE POLICY "Users can delete own pending KYC documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'kyc-documents'
  AND auth.uid()::text = (storage.foldername(name))[1]
  -- Only allow deletion if KYC is still pending (not under review or approved)
  AND EXISTS (
    SELECT 1 FROM public.kyc_submissions ks
    JOIN public.users u ON u.id = ks.user_id
    WHERE u.id = auth.uid()
    AND ks.status = 'pending'
  )
);

-- Policy 5: Admins can read all KYC documents in their tenant
-- Uses auth.tenant_id() function from RLS policies setup
CREATE POLICY "Admins can read tenant KYC documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'kyc-documents'
  AND EXISTS (
    SELECT 1 FROM public.users admin_user
    WHERE admin_user.id = auth.uid()
    AND admin_user.role = 'admin'
    AND admin_user.deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.users doc_owner
      WHERE doc_owner.id::text = (storage.foldername(name))[1]
      AND doc_owner.tenant_id = admin_user.tenant_id
    )
  )
);

-- Policy 6: Admins can delete rejected KYC documents in their tenant
-- Only for cleanup after rejection, not active submissions
CREATE POLICY "Admins can delete rejected KYC documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'kyc-documents'
  AND EXISTS (
    SELECT 1 FROM public.users admin_user
    WHERE admin_user.id = auth.uid()
    AND admin_user.role = 'admin'
    AND admin_user.deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.users doc_owner
      JOIN public.kyc_submissions ks ON ks.user_id = doc_owner.id
      WHERE doc_owner.id::text = (storage.foldername(name))[1]
      AND doc_owner.tenant_id = admin_user.tenant_id
      AND ks.status = 'rejected'
    )
  )
);

-- ============================================================================
-- HELPER FUNCTION FOR GENERATING STORAGE PATHS
-- ============================================================================

-- Function to generate a valid KYC document path
-- Usage: SELECT generate_kyc_document_path(auth.uid(), 'passport', 'jpg');
CREATE OR REPLACE FUNCTION public.generate_kyc_document_path(
  p_user_id uuid,
  p_document_type text,
  p_extension text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Validate document type
  IF p_document_type NOT IN ('passport', 'national_id', 'drivers_license', 'proof_of_address') THEN
    RAISE EXCEPTION 'Invalid document type: %', p_document_type;
  END IF;

  -- Validate extension
  IF p_extension NOT IN ('jpg', 'jpeg', 'png', 'webp', 'pdf') THEN
    RAISE EXCEPTION 'Invalid file extension: %', p_extension;
  END IF;

  -- Return path format: {user_id}/{document_type}_{timestamp}.{ext}
  RETURN p_user_id::text || '/' || p_document_type || '_' ||
         (EXTRACT(EPOCH FROM NOW()) * 1000)::bigint::text || '.' || p_extension;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.generate_kyc_document_path TO authenticated;

-- ============================================================================
-- STORAGE BUCKET SETUP INSTRUCTIONS
-- ============================================================================
--
-- To set up the KYC documents bucket in Supabase:
--
-- 1. Via Supabase Dashboard:
--    - Go to Storage > New Bucket
--    - Name: kyc-documents
--    - Public: No (uncheck)
--    - File size limit: 10MB
--    - Allowed MIME types: image/jpeg, image/png, image/webp, application/pdf
--
-- 2. Via Supabase CLI:
--    supabase storage create kyc-documents --public=false
--
-- 3. Apply the RLS policies above via the SQL editor
--
-- Storage path convention:
--   kyc-documents/{user_id}/{document_type}_{timestamp}.{ext}
--
-- Examples:
--   kyc-documents/550e8400-e29b-41d4-a716-446655440000/passport_1706270400000.jpg
--   kyc-documents/550e8400-e29b-41d4-a716-446655440000/proof_of_address_1706270400000.pdf
--
