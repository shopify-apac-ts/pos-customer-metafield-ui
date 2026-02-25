import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { fetchCustomerMetafields, saveCustomerMetafields } from './api';

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  const { i18n, customer, toast } = shopify;
  const [state, setState] = useState('');
  const [conversations, setConversations] = useState('');
  const [stateChoices, setStateChoices] = useState([]);
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const typeNames = useRef({ state: 'single_line_text_field', conversations: 'multi_line_text_field' });

  function doFetch() {
    setLoading(true);
    setError(null);
    fetchCustomerMetafields(customer.id)
      .then((fields) => {
        console.log(`[metafield-ui] modal loaded state="${fields.state}" conversations="${fields.conversations}" imageUrl="${fields.imageUrl}"`);
        setState(fields.state);
        setConversations(fields.conversations);
        setStateChoices(fields.stateChoices);
        setImageUrl(fields.imageUrl);
        typeNames.current = {
          state: fields.stateTypeName,
          conversations: fields.conversationsTypeName,
        };
      })
      .catch((err) => {
        console.error('[metafield-ui] Failed to load metafields:', err);
        setError(err.message || i18n.translate('load_error'));
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    doFetch();
  }, [customer.id]);

  async function handleSave() {
    console.log('[metafield-ui] handleSave triggered');
    console.log('[metafield-ui]   current state:', JSON.stringify(state));
    console.log('[metafield-ui]   current conversations:', JSON.stringify(conversations));
    console.log('[metafield-ui]   typeNames:', JSON.stringify(typeNames.current));

    setSaving(true);
    setError(null);
    try {
      const result = await saveCustomerMetafields(
        customer.id,
        state,
        conversations,
        typeNames.current.state,
        typeNames.current.conversations,
      );
      console.log('[metafield-ui] save completed, result:', JSON.stringify(result));
      toast.show(i18n.translate('save_success'));
    } catch (err) {
      console.error('[metafield-ui] save failed:', err);
      setError(err.message || i18n.translate('save_error'));
      toast.show(i18n.translate('save_error'));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <s-page heading={i18n.translate('page_title')}>
        <s-scroll-box>
          <s-box padding="large">
            <s-spinner />
          </s-box>
        </s-scroll-box>
      </s-page>
    );
  }

  const hasChoices = stateChoices.length > 0;

  return (
    <s-page heading={i18n.translate('page_title')}>
      <s-scroll-box>
        {imageUrl && (
          <s-box padding="base" blockSize="200px" inlineSize="100%">
            <s-image
              src={imageUrl}
              alt={i18n.translate('customer_image_alt')}
              inlineSize="fill"
              objectFit="contain"
            />
          </s-box>
        )}

        <s-section>
          {error && (
            <s-box padding="base">
              <s-banner status="critical">{error}</s-banner>
            </s-box>
          )}

          <s-box padding="base">
            <s-text type="strong">{i18n.translate('field_state')}</s-text>
          </s-box>

          {hasChoices ? (
            <s-box padding="base">
              <s-choice-list
                values={state ? [state] : []}
                onChange={(e) => {
                  const selected = e.currentTarget.values;
                  console.log('[metafield-ui] choice-list onChange, selected:', JSON.stringify(selected));
                  setState(selected.length > 0 ? selected[0] : '');
                }}
              >
                {stateChoices.map((choice) => (
                  <s-choice key={choice} value={choice}>
                    {choice}
                  </s-choice>
                ))}
              </s-choice-list>
            </s-box>
          ) : (
            <s-box padding="base">
              <s-text-field
                label={i18n.translate('field_state')}
                value={state}
                placeholder={i18n.translate('state_placeholder')}
                onInput={(e) => setState(e.currentTarget.value)}
              />
            </s-box>
          )}

          <s-box padding="base">
            <s-text-area
              label={i18n.translate('field_conversations')}
              value={conversations}
              placeholder={i18n.translate('conversations_placeholder')}
              onInput={(e) => setConversations(e.currentTarget.value)}
            />
          </s-box>

          <s-box padding="base">
            <s-button onClick={doFetch}>
              {i18n.translate('overwrite_with_admin')}
            </s-button>
          </s-box>

          <s-box padding="base">
            <s-button
              type="primary"
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? i18n.translate('saving') : i18n.translate('push_to_db')}
            </s-button>
          </s-box>
        </s-section>
      </s-scroll-box>
    </s-page>
  );
}
