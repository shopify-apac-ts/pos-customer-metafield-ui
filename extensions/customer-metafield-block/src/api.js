const ADMIN_API = 'shopify:admin/api/graphql.json';

const CUSTOMER_METAFIELDS_QUERY = `#graphql
  query CustomerMetafields($id: ID!) {
    customer(id: $id) {
      state: metafield(namespace: "custom", key: "state") {
        value
        type
      }
      conversations: metafield(namespace: "custom", key: "conversations") {
        value
        type
      }
      image: metafield(namespace: "custom", key: "image") {
        reference {
          ... on MediaImage {
            image {
              url
            }
          }
        }
      }
    }
    stateDefinition: metafieldDefinitions(
      ownerType: CUSTOMER
      first: 1
      query: "namespace:custom AND key:state"
    ) {
      edges {
        node {
          type {
            name
          }
          validations {
            name
            value
          }
        }
      }
    }
  }
`;

const METAFIELDS_SET_MUTATION = `#graphql
  mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields {
        key
        namespace
        value
      }
      userErrors {
        field
        message
      }
    }
  }
`;

function customerGid(numericId) {
  return `gid://shopify/Customer/${numericId}`;
}

function isListType(typeName) {
  return typeName?.startsWith('list.');
}

// For list types, the stored value is a JSON array like '["a","b"]'.
// Parse it into a flat array of strings.
function parseMetafieldValue(rawValue, typeName) {
  if (!rawValue) return '';
  if (!isListType(typeName)) return rawValue;
  try {
    const arr = JSON.parse(rawValue);
    return Array.isArray(arr) ? arr : [rawValue];
  } catch {
    return [rawValue];
  }
}

// For list types, encode the value as a JSON array string.
function encodeMetafieldValue(value, typeName) {
  if (!isListType(typeName)) return value;
  const arr = Array.isArray(value) ? value : [value];
  return JSON.stringify(arr);
}

export async function fetchCustomerMetafields(customerId) {
  console.log('[metafield-ui] fetchCustomerMetafields called, customerId:', customerId);
  const gid = customerGid(customerId);

  const requestBody = {
    query: CUSTOMER_METAFIELDS_QUERY,
    variables: { id: gid },
  };

  const res = await fetch(ADMIN_API, {
    method: 'POST',
    body: JSON.stringify(requestBody),
  });

  console.log('[metafield-ui] fetch response status:', res.status);
  const json = await res.json();
  console.log('[metafield-ui] fetch response body:', JSON.stringify(json));

  if (json.errors) {
    console.error('[metafield-ui] GraphQL errors:', JSON.stringify(json.errors));
    throw new Error(json.errors.map((e) => e.message).join(', '));
  }

  const customer = json.data?.customer;

  const defNode = json.data?.stateDefinition?.edges?.[0]?.node;
  const stateTypeName = defNode?.type?.name ?? customer?.state?.type ?? 'single_line_text_field';
  console.log('[metafield-ui] state metafield type:', stateTypeName);

  const choicesValidation = defNode?.validations?.find((v) => v.name === 'choices');
  let stateChoices = [];
  if (choicesValidation) {
    try {
      stateChoices = JSON.parse(choicesValidation.value);
    } catch {
      stateChoices = [];
    }
  }
  console.log('[metafield-ui] parsed stateChoices:', JSON.stringify(stateChoices));

  const rawState = customer?.state?.value ?? '';
  const parsedState = parseMetafieldValue(rawState, stateTypeName);
  // For list types, the UI works with the first selected value as a string
  const stateValue = Array.isArray(parsedState) ? (parsedState[0] ?? '') : parsedState;

  const conversationsType = customer?.conversations?.type ?? 'multi_line_text_field';

  const imageUrl = customer?.image?.reference?.image?.url ?? '';
  console.log('[metafield-ui] imageUrl:', imageUrl);

  const result = {
    state: stateValue,
    conversations: customer?.conversations?.value ?? '',
    stateChoices,
    stateTypeName,
    conversationsTypeName: conversationsType,
    imageUrl,
  };
  console.log('[metafield-ui] fetchCustomerMetafields result:', JSON.stringify(result));
  return result;
}

export async function saveCustomerMetafields(customerId, state, conversations, stateTypeName, conversationsTypeName) {
  const ownerId = customerGid(customerId);

  const stateValue = encodeMetafieldValue(state, stateTypeName);
  const conversationsValue = encodeMetafieldValue(conversations, conversationsTypeName);

  console.log('[metafield-ui] saveCustomerMetafields called');
  console.log('[metafield-ui]   ownerId:', ownerId);
  console.log('[metafield-ui]   state raw:', JSON.stringify(state), '-> encoded:', stateValue);
  console.log('[metafield-ui]   stateTypeName:', stateTypeName);
  console.log('[metafield-ui]   conversations raw:', JSON.stringify(conversations), '-> encoded:', conversationsValue);
  console.log('[metafield-ui]   conversationsTypeName:', conversationsTypeName);

  const requestBody = {
    query: METAFIELDS_SET_MUTATION,
    variables: {
      metafields: [
        {
          ownerId,
          namespace: 'custom',
          key: 'state',
          value: stateValue,
        },
        {
          ownerId,
          namespace: 'custom',
          key: 'conversations',
          value: conversationsValue,
        },
      ],
    },
  };

  console.log('[metafield-ui] mutation request body:', JSON.stringify(requestBody));

  const res = await fetch(ADMIN_API, {
    method: 'POST',
    body: JSON.stringify(requestBody),
  });

  console.log('[metafield-ui] mutation response status:', res.status);
  const json = await res.json();
  console.log('[metafield-ui] mutation response body:', JSON.stringify(json));

  if (json.errors) {
    console.error('[metafield-ui] mutation GraphQL errors:', JSON.stringify(json.errors));
    throw new Error(json.errors.map((e) => e.message).join(', '));
  }

  const userErrors = json.data?.metafieldsSet?.userErrors ?? [];
  if (userErrors.length > 0) {
    console.error('[metafield-ui] mutation userErrors:', JSON.stringify(userErrors));
    throw new Error(userErrors.map((e) => e.message).join(', '));
  }

  console.log('[metafield-ui] mutation success:', JSON.stringify(json.data.metafieldsSet.metafields));
  return json.data.metafieldsSet.metafields;
}
