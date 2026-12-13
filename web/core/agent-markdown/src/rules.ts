// The rules of the policy as switches. Every check consults them, so that the
// mutation test can prove the attack corpus notices the loss of any one rule.

/**
 * The rules of the policy, each of which the mutation test switches off to
 * prove that the corpus notices its absence. Internal: the package entry does
 * not export them, and no application can switch a rule off.
 */
export const POLICY_RULES = Object.freeze([
  'protocol',
  'absolute',
  'credentials',
  'external',
  'prefix-match',
  'references',
  'image-block',
  'image-allow-list',
  'raw-html',
  'link-text',
  'max-depth',
  'max-nodes',
  'code-lang',
] as const);

export type PolicyRule = (typeof POLICY_RULES)[number];

/** Which rules are off. Only tests pass anything but `NO_RULES_OFF`. */
export type RulesOff = (rule: PolicyRule) => boolean;

export const NO_RULES_OFF: RulesOff = () => false;
