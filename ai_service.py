from openai import OpenAI


def test_prompt(api_key, base_url, model, prompt_content, user_input):
    """
    调用 OpenAI 兼容 API 测试 prompt 效果
    prompt_content: 系统 prompt（作为 system message）
    user_input:     用户输入（作为 user message）
    """
    client = OpenAI(api_key=api_key, base_url=base_url)
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": prompt_content},
            {"role": "user", "content": user_input}
        ],
        stream=False
    )
    return response.choices[0].message.content
