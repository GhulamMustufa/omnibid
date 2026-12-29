/**
 * Technology Matching & Normalization Engine
 * 
 * Accurately detects technologies with alias awareness, boundary protection,
 * and punctuation handling (e.g. C vs C++, C vs CSS, Go vs Django).
 */

import { hasNonNegatedMatch } from './negation';

export interface TechnologyMatch {
  matched: boolean;
  technology: string;
  matchedAlias?: string;
  sourceContext?: string;
}

// Curated technology aliases and family expansions
export const TECH_ALIASES: Record<string, string[]> = {
  'c': ['c', 'ansi c', 'c programming', 'c language', 'embedded c'],
  'c++': ['c++', 'cpp', 'c plus plus', 'c/c++'],
  'c#': ['c#', 'csharp', 'c-sharp', 'c sharp', '.net', 'dotnet'],
  'go': ['go', 'golang'],
  'java': ['java', 'core java', 'java ee', 'jakarta ee', 'jvm'],
  'javascript': ['javascript', 'js', 'vanilla js', 'es6', 'ecmascript'],
  'typescript': ['typescript', 'ts'],
  'php': ['php', 'laravel', 'symfony', 'codeigniter', 'wordpress', 'wp', 'woocommerce'],
  'wordpress': ['wordpress', 'wp', 'woocommerce', 'elementor'],
  'ruby': ['ruby', 'ruby on rails', 'rails'],
  'python': ['python', 'python3', 'py', 'django', 'flask', 'fastapi'],
  'rust': ['rust', 'rustlang'],
  'web3': ['web3', 'solana', 'ethereum', 'solidity', 'smart contract', 'smart contracts', 'blockchain', 'crypto', 'nft', 'defi', 'dapp'],
  'solana': ['solana', 'anchor framework'],
  'solidity': ['solidity'],
  'vue': ['vue', 'vue.js', 'vuejs', 'vue3', 'vue2', 'nuxt', 'nuxt.js'],
  'react': ['react', 'react.js', 'reactjs', 'next.js', 'nextjs'],
  'angular': ['angular', 'angularjs', 'angular 2+'],
  'node': ['node', 'node.js', 'nodejs', 'express', 'express.js'],
};

/**
 * Escapes regex special characters except those that might be part of programming languages (+, #, .)
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether an excluded technology matches a discrete technology tag (e.g., from an array of tags).
 * In an array of tags, items are already delimited tokens.
 */
export function matchesTechnologyTag(tag: string, excludedTech: string): boolean {
  const normTag = tag.trim().toLowerCase();
  const normExcluded = excludedTech.trim().toLowerCase();

  if (!normTag || !normExcluded) return false;

  // Direct exact match
  if (normTag === normExcluded) return true;

  // Check alias mappings
  const aliases = TECH_ALIASES[normExcluded] || [normExcluded];
  for (const alias of aliases) {
    if (normTag === alias) return true;
  }

  // Handle specific short-name exclusions
  if (normExcluded === 'c') {
    // Excluded 'C' MUST NOT match C++, C#, CSS, CI/CD, Objective-C
    if (normTag === 'c++' || normTag === 'cpp' || normTag === 'c#' || normTag === 'csharp' || 
        normTag === 'css' || normTag.includes('ci/cd') || normTag.includes('objective-c')) {
      return false;
    }
    return normTag === 'c' || normTag === 'ansi c' || normTag === 'embedded c' || normTag === 'c programming';
  }

  if (normExcluded === 'go') {
    // Excluded 'Go' MUST NOT match Django, MongoDB, Algolia, Google
    if (normTag === 'django' || normTag === 'mongodb' || normTag.includes('google') || normTag.includes('algolia')) {
      return false;
    }
    return normTag === 'go' || normTag === 'golang';
  }

  if (normExcluded === 'java') {
    // Excluded 'Java' MUST NOT match JavaScript
    if (normTag.includes('javascript') || normTag === 'js') {
      return false;
    }
    return normTag === 'java' || normTag === 'core java' || normTag === 'java ee' || normTag === 'jakarta ee';
  }

  if (normExcluded === 'ruby') {
    // Excluded 'Ruby' MUST NOT match Rust
    if (normTag.includes('rust')) return false;
    return normTag === 'ruby' || normTag === 'ruby on rails' || normTag === 'rails';
  }

  // For multi-word excluded tech like 'web3' or 'smart contracts'
  for (const alias of aliases) {
    if (normTag === alias) return true;
    // Word boundary match inside compound tags (e.g. 'solana-web3.js' or 'ethereum smart contracts')
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(alias)}($|[^a-zA-Z0-9])`, 'i');
    if (regex.test(normTag)) return true;
  }

  return false;
}

/**
 * Checks whether an excluded technology matches freeform text (e.g., job problem statement or description).
 * Uses strict word-boundary and character-boundary checks to prevent false positives.
 */
export function matchesTechnologyText(text: string, excludedTech: string): boolean {
  const normExcluded = excludedTech.trim().toLowerCase();
  if (!text || !normExcluded) return false;

  const aliases = TECH_ALIASES[normExcluded] || [normExcluded];

  // 1. Special Handling: 'C'
  if (normExcluded === 'c') {
    // Must NOT match CSS, CI/CD, C++, C#, Objective-C, React, etc.
    // Must match: " C ", "written in C", "ANSI C", "C/C++", "C programming", "C language"
    const strictPatterns = [
      /\b(?:ansi\s*c|embedded\s*c|c\s*programming|c\s*language)\b/i,
      /(?:^|[^a-zA-Z0-9_#+/\-])c(?=[/\\]c\+\+)/i, // C/C++
      /(?:^|[^a-zA-Z0-9_#+/\-])c(?![a-zA-Z0-9_#+/\-])/i // Standalone C
    ];

    // Verify context isn't CSS or CI/CD or Objective-C
    for (const pattern of strictPatterns) {
      const match = pattern.exec(text);
      if (match) {
        // Double-check matched index around surrounding text
        const matchedIndex = match.index;
        const snippet = text.slice(Math.max(0, matchedIndex - 12), Math.min(text.length, matchedIndex + 15)).toLowerCase();
        
        if (snippet.includes('css') || 
            snippet.includes('ci/cd') || 
            snippet.includes('objective-c') || 
            snippet.includes('c++') || 
            snippet.includes('c#') ||
            snippet.includes('ctrl') ||
            snippet.includes('section c')) {
          continue;
        }
        return true;
      }
    }
    return false;
  }

  // 2. Special Handling: 'Go'
  if (normExcluded === 'go') {
    // Must NOT match Django, MongoDB, Google, Algorithm, Ongoing, "go live", "go to"
    if (/\bgolang\b/i.test(text)) return true;
    
    // Explicit Go technical contexts
    const goTechPatterns = [
      /\bgo\s*(?:backend|developer|engineer|service|microservice|language|programming|code|routine|routines|grpc)\b/i,
      /\b(?:written in|built with|stack:\s*.*|using)\s*go\b/i,
      /\bgo\s*(?:1\.\d+)\b/i,
    ];
    for (const pat of goTechPatterns) {
      if (pat.test(text)) return true;
    }
    return false;
  }

  // 3. Special Handling: 'Java'
  if (normExcluded === 'java') {
    // Must NOT match JavaScript
    const javaRegex = /\bjava\b(?!\s*script)/i;
    return hasNonNegatedMatch(text, javaRegex);
  }

  // 4. Special Handling: 'Ruby'
  if (normExcluded === 'ruby') {
    return hasNonNegatedMatch(text, /\b(?:ruby|ruby\s*on\s*rails|rails)\b/i);
  }

  // 5. Special Handling: 'Rust'
  if (normExcluded === 'rust') {
    // Must NOT match trust, crust, frustrated
    return hasNonNegatedMatch(text, /\b(?:rust|rustlang)\b/i);
  }

  // 6. Special Handling: 'Web3' / Crypto
  if (normExcluded === 'web3' || normExcluded === 'crypto') {
    for (const alias of aliases) {
      const regex = new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i');
      if (hasNonNegatedMatch(text, regex)) return true;
    }
    return false;
  }

  // 7. General Technologies: Word-boundary matching across all aliases
  for (const alias of aliases) {
    const escaped = escapeRegex(alias);
    const regex = new RegExp(`(?:^|[^a-zA-Z0-9_])${escaped}(?:$|[^a-zA-Z0-9_])`, 'i');
    if (hasNonNegatedMatch(text, regex)) {
      return true;
    }
  }

  return false;
}

/**
 * Checks all job requirements, problem text, and hidden requirements against excluded technologies.
 * Returns the first violation found, or null if all clean.
 */
export function checkExcludedTechnologyViolation(
  technicalRequirements: string[],
  actualProblem: string,
  hiddenRequirements: string[] | undefined,
  excludedTechnologies: string[]
): { violated: boolean; technology: string; matchedIn: string } | null {
  if (!excludedTechnologies || excludedTechnologies.length === 0) {
    return null;
  }

  for (const excluded of excludedTechnologies) {
    const clean = excluded.trim();
    if (!clean) continue;

    // 1. Check discrete technical requirements tags (highest confidence)
    for (const tag of technicalRequirements) {
      if (matchesTechnologyTag(tag, clean)) {
        return {
          violated: true,
          technology: excluded,
          matchedIn: `Technical Requirements: "${tag}"`,
        };
      }
    }

    // 2. Check hidden requirements tags
    if (hiddenRequirements && hiddenRequirements.length > 0) {
      for (const tag of hiddenRequirements) {
        if (matchesTechnologyTag(tag, clean)) {
          return {
            violated: true,
            technology: excluded,
            matchedIn: `Hidden Requirements: "${tag}"`,
          };
        }
      }
    }

    // 3. Check actual problem text with strict boundary checks
    if (matchesTechnologyText(actualProblem, clean)) {
      return {
        violated: true,
        technology: excluded,
        matchedIn: `Job Problem Description`,
      };
    }
  }

  return null;
}
