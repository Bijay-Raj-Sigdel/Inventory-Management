/**
 * Helper utilities for Computer Logs and Issue Reports
 */

export interface ExtractedReporterContact {
  phone?: string | null
  email?: string | null
}

export interface ResolvedLogDevice {
  hostName: string
  imsCode: string
  ipAddress: string
}

/**
 * Checks if a string is an IPv4 address
 */
export function isIpAddress(value?: string | null): boolean {
  if (!value) return false
  return /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(
    value.trim()
  )
}

/**
 * Resolves accurate Hostname, IMS Code, and IP Address for any log entry
 */
export function resolveLogDeviceInfo(log: {
  computer?: {
    host_name?: string | null
    ims_code?: string | null
    ip_address?: string | null
  } | null
  computer_ims?: string | null
  display_ims?: string | null
  ip_address?: string | null
}): ResolvedLogDevice {
  const comp = log.computer
  const compHost = comp?.host_name?.trim() || ''
  const compIms = comp?.ims_code?.trim() || ''
  const compIp = comp?.ip_address?.trim() || ''

  const rawDisplay = (log.display_ims || '').trim()
  const rawComputerIms = (log.computer_ims || '').trim()
  const rawLogIp = (log.ip_address || '').trim()

  // 1. IP Address resolution
  let ipAddress = rawLogIp || compIp
  if (!ipAddress && isIpAddress(rawDisplay)) ipAddress = rawDisplay
  if (!ipAddress && isIpAddress(rawComputerIms)) ipAddress = rawComputerIms

  // 2. IMS Code resolution
  let imsCode = compIms
  if (
    !imsCode &&
    rawComputerIms &&
    !isIpAddress(rawComputerIms) &&
    (rawComputerIms.toUpperCase().startsWith('IMS') || rawComputerIms.toUpperCase().startsWith('NRB'))
  ) {
    imsCode = rawComputerIms
  }
  if (
    !imsCode &&
    rawDisplay &&
    !isIpAddress(rawDisplay) &&
    (rawDisplay.toUpperCase().startsWith('IMS') || rawDisplay.toUpperCase().startsWith('NRB'))
  ) {
    imsCode = rawDisplay
  }
  if (!imsCode && compIms) {
    imsCode = compIms
  }

  // 3. Hostname resolution
  let hostName = compHost
  if (!hostName) {
    if (
      rawDisplay &&
      !isIpAddress(rawDisplay) &&
      !rawDisplay.toUpperCase().startsWith('IMS') &&
      !rawDisplay.toUpperCase().startsWith('NRB')
    ) {
      hostName = rawDisplay
    } else if (
      rawComputerIms &&
      !isIpAddress(rawComputerIms) &&
      !rawComputerIms.toUpperCase().startsWith('IMS') &&
      !rawComputerIms.toUpperCase().startsWith('NRB')
    ) {
      hostName = rawComputerIms
    } else if (imsCode) {
      hostName = imsCode
    } else if (ipAddress) {
      hostName = ipAddress
    } else {
      hostName = 'Workstation'
    }
  }

  if (!imsCode && rawComputerIms && !isIpAddress(rawComputerIms) && rawComputerIms !== hostName) {
    imsCode = rawComputerIms
  }
  if (!imsCode && rawDisplay && !isIpAddress(rawDisplay) && rawDisplay !== hostName) {
    imsCode = rawDisplay
  }

  return {
    hostName: hostName || 'Workstation',
    imsCode: imsCode || '',
    ipAddress: ipAddress || '',
  }
}

/**
 * Extracts a concise, clean problem description from log description strings,
 * stripping out redundant user portal boilerplate headers and contact trailers.
 */
export function extractCleanLogDescription(description?: string | null): string {
  if (!description) return ''
  let trimmed = description.trim()

  // 1. Check for standard 'Problem Description:' section in user reports
  const marker = 'Problem Description:'
  const markerIdx = trimmed.indexOf(marker)
  if (markerIdx !== -1) {
    trimmed = trimmed.slice(markerIdx + marker.length).trim()
  }

  // 2. If it starts with [Issue Report from User Portal]
  if (trimmed.startsWith('[Issue Report from User Portal]')) {
    const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean)
    const contentLines = lines.filter(
      (l) =>
        !l.startsWith('[Issue Report') &&
        !l.startsWith('Device Hostname:') &&
        !l.startsWith('IMS Code:') &&
        !l.startsWith('Reporter:') &&
        !l.startsWith('Staff Code:') &&
        !l.startsWith('Contact Phone:') &&
        !l.startsWith('Contact Number:') &&
        !l.startsWith('Contact:') &&
        !l.startsWith('Phone:') &&
        !l.startsWith('Mobile:') &&
        !l.startsWith('Email:') &&
        !l.startsWith('Urgency:') &&
        !l.startsWith('Category:')
    )
    trimmed = contentLines.join('\n').trim()
  }

  // 3. Strip any parenthesized / bracketed contact / staff code / phone blocks anywhere
  trimmed = trimmed.replace(
    /\s*[\(\[]\s*(?:Contact(?:\s*(?:Number|Phone|No\.?))?|Phone(?:\s*Number)?|Mobile(?:\s*Number)?|Staff\s*Code)\s*:[\s\S]*?[\)\]]/gi,
    ''
  )

  // 4. Strip standalone lines containing contact / staff code / phone
  const lines = trimmed.split('\n').map((l) => l.trim())
  const filtered = lines.filter((l) => {
    if (!l) return false
    return !/^(?:Contact(?:\s*(?:Number|Phone|No\.?))?|Phone(?:\s*Number)?|Mobile(?:\s*Number)?|Staff\s*Code)\s*:/i.test(l)
  })
  trimmed = filtered.join('\n').trim()

  // 5. Strip trailing / inline Contact / Phone / Mobile / Staff Code patterns
  trimmed = trimmed
    .replace(
      /\s*\bContact(?:\s*(?:Number|Phone|No\.?))?\s*:\s*[^,\n]+(?:,\s*(?:Phone|Email|Mobile|Staff\s*Code)\s*:[^,\n]+)*/gi,
      ''
    )
    .replace(/\s*\bStaff\s*Code\s*:\s*[^\s,)]+/gi, '')
    .replace(/\s*\b(?:Phone|Mobile)(?:\s*Number)?\s*:\s*[^\s,)]+/gi, '')
    .replace(/\s*,\s*$/, '')
    .trim()

  return trimmed
}

/**
 * Extracts contact information (Phone & Email) embedded in log descriptions
 */
export function extractContactInfoFromDescription(description?: string | null): ExtractedReporterContact {
  if (!description) return {}
  const res: ExtractedReporterContact = {}

  // Match Phone: ...
  const phoneMatch = description.match(/Phone\s*:\s*([^\s,)]+)/i)
  if (phoneMatch) {
    res.phone = phoneMatch[1].trim()
  }

  // Match Email: ...
  const emailMatch = description.match(/Email\s*:\s*([^\s,)]+)/i)
  if (emailMatch) {
    res.email = emailMatch[1].trim()
  }

  return res
}
